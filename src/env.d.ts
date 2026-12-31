declare module '*.wgsl?raw' {
  const source: string;
  export default source;
}

declare module '*.css';

// Minimal WebGPU surface types keep the project self-contained at type-check time.
// The browser provides the actual WebGPU implementation at runtime.
type GPUTextureFormat = string;
interface GPUTexture {
  createView(): unknown;
  destroy(): void;
}
interface GPUCanvasContext {
  configure(configuration: { device: GPUDevice; format: GPUTextureFormat; alphaMode?: string }): void;
  getCurrentTexture(): GPUTexture;
}
interface GPUShaderModule {
  getCompilationInfo(): Promise<{ messages: Array<{ type: string; message: string }> }>;
}
interface GPUDevice {
  readonly lost: Promise<{ message: string }>;
  onuncapturederror: ((event: { error: { message: string } }) => void) | null;
  pushErrorScope(filter: 'validation' | 'out-of-memory' | 'internal'): void;
  popErrorScope(): Promise<{ message: string } | null>;
  readonly queue: {
    writeBuffer(buffer: unknown, bufferOffset: number, data: ArrayBufferView): void;
    submit(commandBuffers: unknown[]): void;
  };
  createShaderModule(descriptor: { label?: string; code: string }): GPUShaderModule;
  createRenderPipeline(descriptor: unknown): {
    getBindGroupLayout(index: number): unknown;
  };
  createBuffer(descriptor: { label?: string; size: number; usage: number }): unknown;
  createBindGroup(descriptor: unknown): unknown;
  createTexture(descriptor: unknown): GPUTexture;
  createCommandEncoder(descriptor?: unknown): {
    beginRenderPass(descriptor: unknown): {
      setPipeline(pipeline: unknown): void;
      setBindGroup(index: number, bindGroup: unknown): void;
      setVertexBuffer(slot: number, buffer: unknown): void;
      draw(vertexCount: number): void;
      end(): void;
    };
    finish(): unknown;
  };
}
interface GPUAdapter {
  requestDevice(): Promise<GPUDevice>;
}
interface GPU {
  requestAdapter(options?: { powerPreference?: string }): Promise<GPUAdapter | null>;
  getPreferredCanvasFormat(): GPUTextureFormat;
}
interface Navigator {
  readonly gpu?: GPU;
}
