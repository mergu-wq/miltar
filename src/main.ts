import shaderCode from './shaders/surface.wgsl?raw';
import './style.css';
import { buildDisplayModel } from './geometry';
import { lookAt4, multiply4, perspective4, type Vec3 } from './math';

const canvas = document.querySelector<HTMLCanvasElement>('#viewport');
const statusLabel = document.querySelector<HTMLElement>('#render-status')!;
const unsupported = document.querySelector<HTMLElement>('#unsupported')!;
const fpsLabel = document.querySelector<HTMLElement>('#fps')!;

if (!canvas) throw new Error('The #viewport canvas is missing from index.html.');

const BUFFER_USAGE = { VERTEX: 0x20, COPY_DST: 0x08, UNIFORM: 0x40 };
const TEXTURE_USAGE = { RENDER_ATTACHMENT: 0x10 };
// Near-orthographic-feeling side presentation for repeatable visual comparisons.
const resetCamera = { theta: 0.24, phi: 1.31, radius: 7.55 };
let theta = resetCamera.theta;
let phi = resetCamera.phi;
let radius = resetCamera.radius;
const target: Vec3 = [0.42, -0.10, 0];
let pointerDown = false;
let lastPointerX = 0;
let lastPointerY = 0;
let frameCount = 0;
let lastFpsTime = performance.now();

function showUnsupported(message: string): void {
  unsupported.hidden = false;
  const title = unsupported.querySelector('strong');
  const span = unsupported.querySelector('span');
  if (title) title.textContent = '3D görüntüleme başlatılamadı';
  if (span) span.textContent = message;
  statusLabel.textContent = 'RENDER ERROR';
  statusLabel.style.color = '#e5a17d';
}

function cameraPosition(): Vec3 {
  return [
    target[0] + radius * Math.sin(phi) * Math.sin(theta),
    target[1] + radius * Math.cos(phi),
    target[2] + radius * Math.sin(phi) * Math.cos(theta)
  ];
}

function resizeCanvas(device: GPUDevice, context: GPUCanvasContext, format: GPUTextureFormat, depthTexture: { current: GPUTexture | null }): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = Math.max(1, Math.floor(canvas!.clientWidth * dpr));
  const height = Math.max(1, Math.floor(canvas!.clientHeight * dpr));
  if (canvas!.width === width && canvas!.height === height) return;
  canvas!.width = width;
  canvas!.height = height;
  context.configure({ device, format, alphaMode: 'opaque' });
  depthTexture.current?.destroy();
  depthTexture.current = device.createTexture({
    size: [width, height, 1],
    format: 'depth24plus',
    usage: TEXTURE_USAGE.RENDER_ATTACHMENT
  });
}

async function start(): Promise<void> {
  if (!('gpu' in navigator) || !navigator.gpu) {
    showUnsupported('Bu tarayıcıda WebGPU bulunamadı. Güncel Edge/Chrome ve donanım hızlandırma deneyin.');
    return;
  }

  let validationScopeOpen = false;
  let activeDevice: GPUDevice | null = null;
  try {
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) {
      showUnsupported('WebGPU adaptörü başlatılamadı. Tarayıcı donanım hızlandırmasını kontrol edin.');
      return;
    }
    const device = await adapter.requestDevice();
    activeDevice = device;
    device.onuncapturederror = (event) => {
      console.error('Uncaptured WebGPU error:', event.error.message);
      showUnsupported(`WebGPU çizim hatası: ${event.error.message}`);
    };
    const context = (canvas as HTMLCanvasElement & { getContext(type: 'webgpu'): GPUCanvasContext | null }).getContext('webgpu');
    if (!context) {
      showUnsupported('Canvas WebGPU bağlamı oluşturulamadı.');
      return;
    }

    const format = navigator.gpu.getPreferredCanvasFormat();
    device.pushErrorScope('validation');
    validationScopeOpen = true;
    const shaderModule = device.createShaderModule({ label: 'Surface PBR WGSL', code: shaderCode });
    const shaderInfo = await shaderModule.getCompilationInfo();
    const shaderErrors = shaderInfo.messages.filter((message) => message.type === 'error');
    if (shaderErrors.length > 0) {
      await device.popErrorScope();
      validationScopeOpen = false;
      throw new Error(shaderErrors.map((message) => message.message).join(' | '));
    }
    const pipeline = device.createRenderPipeline({
      label: 'Procedural display model pipeline',
      layout: 'auto',
      vertex: {
        module: shaderModule,
        entryPoint: 'vertexMain',
        buffers: [{
          arrayStride: 44,
          stepMode: 'vertex',
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x3' },
            { shaderLocation: 1, offset: 12, format: 'float32x3' },
            { shaderLocation: 2, offset: 24, format: 'float32x3' },
            { shaderLocation: 3, offset: 36, format: 'float32' },
            { shaderLocation: 4, offset: 40, format: 'float32' }
          ]
        }]
      },
      fragment: {
        module: shaderModule,
        entryPoint: 'fragmentMain',
        targets: [{ format }]
      },
      primitive: {
        topology: 'triangle-list',
        frontFace: 'ccw',
        cullMode: 'none'
      },
      depthStencil: {
        format: 'depth24plus',
        depthWriteEnabled: true,
        depthCompare: 'less'
      }
    });

    const pipelineError = await device.popErrorScope();
    validationScopeOpen = false;
    if (pipelineError) throw new Error(`Render pipeline doğrulama hatası: ${pipelineError.message}`);

    const modelData = buildDisplayModel();
    if (modelData.length === 0 || modelData.length % 11 !== 0) {
      throw new Error(`Geometri verisi geçersiz: ${modelData.length} float`);
    }
    for (let i = 0; i < modelData.length; i++) {
      if (!Number.isFinite(modelData[i])) throw new Error(`Geometride geçersiz sayı bulundu (index ${i})`);
    }
    const vertexBuffer = device.createBuffer({
      label: 'Procedural exterior geometry',
      size: modelData.byteLength,
      usage: BUFFER_USAGE.VERTEX | BUFFER_USAGE.COPY_DST
    });
    device.queue.writeBuffer(vertexBuffer, 0, modelData);

    const uniformBuffer = device.createBuffer({
      label: 'Scene uniforms',
      size: 128,
      usage: BUFFER_USAGE.UNIFORM | BUFFER_USAGE.COPY_DST
    });
    const bindGroup = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: uniformBuffer } }]
    });
    const uniforms = new Float32Array(32);
    const depthTexture: { current: GPUTexture | null } = { current: null };
    resizeCanvas(device, context, format, depthTexture);
    window.addEventListener('resize', () => resizeCanvas(device, context, format, depthTexture));

    statusLabel.textContent = `WEBGPU ACTIVE · ${modelData.length / 11} VERTICES`;
    statusLabel.style.color = '#a7c6a3';

    let deviceLost = false;
    device.lost.then((info) => {
      deviceLost = true;
      showUnsupported(`WebGPU bağlantısı kapandı: ${info.message || 'bilinmeyen neden'}`);
    });

    const render = (now: number): void => {
      if (deviceLost) return;
      try {
        resizeCanvas(device, context, format, depthTexture);
        const eye = cameraPosition();
        const view = lookAt4(eye, target);
        const projection = perspective4(Math.PI / 4.0, canvas!.width / canvas!.height, 0.1, 60.0);
        const viewProjection = multiply4(projection, view);
        uniforms.set(viewProjection, 0);
        uniforms.set([eye[0], eye[1], eye[2], 1], 16);
        uniforms.set([-0.42, 0.82, 0.38, 0], 20);
        uniforms.set([5.05, 4.85, 4.55, 1], 24);
        uniforms.set([0.40, 0.45, 0.50, 1], 28);
        device.queue.writeBuffer(uniformBuffer, 0, uniforms);

        const encoder = device.createCommandEncoder({ label: 'Frame encoder' });
        const pass = encoder.beginRenderPass({
          colorAttachments: [{
            view: context.getCurrentTexture().createView(),
            clearValue: { r: 0.12, g: 0.14, b: 0.16, a: 1 },
            loadOp: 'clear',
            storeOp: 'store'
          }],
          depthStencilAttachment: {
            view: depthTexture.current!.createView(),
            depthClearValue: 1,
            depthLoadOp: 'clear',
            depthStoreOp: 'store'
          }
        });
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, bindGroup);
        pass.setVertexBuffer(0, vertexBuffer);
        pass.draw(modelData.length / 11);
        pass.end();
        device.queue.submit([encoder.finish()]);

        frameCount++;
        if (now - lastFpsTime >= 1000) {
          fpsLabel.textContent = `${Math.round(frameCount * 1000 / (now - lastFpsTime))} FPS`;
          frameCount = 0;
          lastFpsTime = now;
        }
        requestAnimationFrame(render);
      } catch (error) {
        console.error('WebGPU frame failed:', error);
        showUnsupported(error instanceof Error ? error.message : String(error));
      }
    };
    requestAnimationFrame(render);

  } catch (error) {
    if (validationScopeOpen) {
      try { await activeDevice?.popErrorScope(); } catch { /* ignore cleanup failure */ }
    }
    console.error('WebGPU initialization failed:', error);
    showUnsupported(error instanceof Error ? error.message : String(error));
  }
}

canvas.addEventListener('pointerdown', (event) => {
  pointerDown = true;
  lastPointerX = event.clientX;
  lastPointerY = event.clientY;
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (!pointerDown) return;
  const dx = event.clientX - lastPointerX;
  const dy = event.clientY - lastPointerY;
  lastPointerX = event.clientX;
  lastPointerY = event.clientY;
  theta -= dx * 0.008;
  phi = Math.max(0.22, Math.min(Math.PI - 0.22, phi + dy * 0.006));
});
canvas.addEventListener('pointerup', () => { pointerDown = false; });
canvas.addEventListener('pointercancel', () => { pointerDown = false; });
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  radius = Math.max(3.7, Math.min(10.5, radius + event.deltaY * 0.004));
}, { passive: false });
canvas.addEventListener('dblclick', () => {
  theta = resetCamera.theta;
  phi = resetCamera.phi;
  radius = resetCamera.radius;
});

void start();
