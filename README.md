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

## Referans odaklı görsel geliştirme

Model, tek bir tahmine göre değil, yan görünüş ve tel-kafes/3D görsel referanslarıyla karşılaştırılarak geliştirilecektir. Referans sayfalarındaki görseller yalnızca görsel inceleme içindir; dosyaları depoya kopyalamıyoruz.

- [M4A1 ürün fotoğrafı — yan görünüş](https://www.sportsmansoutdoorsuperstore.com/products2.cfm/id/113775/le6920socom/colt-m4a1-carbine-5.56x45-nato-le6920-series-socom)
- [M4 Carbine tel-kafes sunumu](https://www.behance.net/gallery/120143003/M4-Carbine-Assault-Rifle)
- [Gri 3D tarama görünüşü](https://www.turbosquid.com/3d-models/3d-3d-scan-and-photo-reference-m4a1-rra-sa-e01-edge-model-1807873)

Karşılaştırma turu: aynı açı ve benzer kadrajda ekran görüntüsü al → silueti ve yüzey ayrımlarını kontrol et → prosedürel geometri/materyal kodunu düzelt → yeniden görüntüle. Gemini gibi görsel modellerden alınan fotogerçekçi yeniden üretimler yardımcı görsel olabilir; tek başına ölçü veya teknik doğruluk kanıtı sayılmaz.

## v0.2.0 görsel güncellemeleri

- Daha yüksek üç çeyrek varsayılan kamera açısı.
- Daha aydınlık stüdyo aydınlatması.
- Dipçik ve el kundağında yüzey üzerinde kalan dekoratif inlay paneller.
- Modelin tamamı statik sergileme prop'u olarak kalır; iç mekanizma veya işlevsel kontrol üretilmez.

## Teknoloji

- TypeScript: sahne, prosedürel geometri, kamera, WebGPU kurulumu.
- WGSL: vertex/fragment shader ve metalik-pürüzlülük tabanlı ışıklandırma.
- Vite: yerel geliştirme sunucusu ve paketleme.

WebGPU destekli güncel bir tarayıcı gerekir. WebGPU sayfa güvenliği nedeniyle `localhost` veya HTTPS üzerinden çalıştırılmalıdır.
