# M4A1-inspired procedural 3D visual study

Bu proje, TypeScript ve WGSL kullanarak WebGPU üzerinde sıfırdan geometri oluşturan bir **statik, işlevsiz dış görünüş çalışmasıdır**. Harici GLB/OBJ/FBX model veya görsel dosyası kullanmaz.

> Model, M4A1 siluetinden esinlenen bir sergileme prop'udur. Gerçek çalışma mekanizması, iç aksam, üretim ölçüsü veya işlevsel montaj ayrıntısı içermez.

## Çalıştırma

1. Bilgisayarında güncel Node.js LTS kurulu olsun.
2. Bu klasörde terminal aç.
3. Bağımlılıkları kur:

   ```bash
   npm install
   ```

4. Geliştirme sunucusunu başlat:

   ```bash
   npm run dev
   ```

5. Terminalde gösterilen yerel adresi (genellikle `http://localhost:5173`) Edge veya Chrome'da aç.

Üretim derlemesi için:

```bash
npm run build
```

## Kontroller

- Sol tuşla sürükle: modeli döndür.
- Fare tekerleği: yakınlaş / uzaklaş.
- Çift tık: başlangıç görünümüne dön.

## Teknoloji

- TypeScript: sahne, prosedürel geometri, kamera, WebGPU kurulumu.
- WGSL: vertex/fragment shader ve metalik-pürüzlülük tabanlı ışıklandırma.
- Vite: yerel geliştirme sunucusu ve paketleme.

WebGPU destekli güncel bir tarayıcı gerekir. WebGPU sayfa güvenliği nedeniyle `localhost` veya HTTPS üzerinden çalıştırılmalıdır.
