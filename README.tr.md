# Butterdown

**Tost neden hep tereyağlı tarafının üstüne düşer?** Üç dilim, aynı elin aynı dürtmesiyle, aynı anda üç ayrı masadan kayıyor. Şeritler her dilimin kenardan devrilişini, düşerken dönüşünü ve yere hangi yüzüyle değdiğini gösteriyor.

[English](README.md) | **Türkçe**

![Yemek masasından, mutfak tezgâhından ve üç metrelik bir masadan düşen üç dilim; her düşüşün izi ve yüz atışın çetelesi](docs/media/hero.gif)

**Canlı demo: [mehmetburaktaskaya.github.io/butterdown](https://mehmetburaktaskaya.github.io/butterdown/)**

## Neden yaptım

Mutfak zeminine yeterince kahvaltı kaptırdım; artık tesadüfe inanmıyorum. "Yağlı taraf daha ağır" açıklaması da içime hiç sinmedi. Bütün dilime yayılmış birkaç gram tereyağının dilimi yönlendirebilmesi mümkün görünmüyordu. Sonra birinin bu soruyu doksanlarda ciddi ciddi çözdüğünü ve cevabın masanın yüksekliği olduğunu okudum. Fazla derli toplu geldi.

Ben de mekaniği kendim yazdım: masanın kenarında duran sert bir dilim, onu tutan sürtünme, kenardan ayrıldığı an ve düşüş. Boş zaman projesi; model küçük. Çıkan sonuç büyük ölçüde o derli toplu cevap, ama beklediğimden fazla istisnası var. Yemek masasından hafifçe itilen bir dilimin yarım turdan biraz fazlasına vakti oluyor. Yalnız sonuç, dürtmenin nasıl yapıldığına halk arasında anlatılandan çok daha bağlı ve tezgâh yüksekliği kuralın bozulmaya başladığı yere şimdiden yakın.

## Ekranda ne var

- **Üç şerit, tek dürtme.** Her atışın bir itme hızı ve bir taşma payı var; ikisi de ayarlardaki değerlerin etrafından çekiliyor. Üç şerit de aynı çekilişi alır. Her şeridin masa yüksekliği ayrıdır, istenirse itmesi de ayrı verilebilir.
- **İz.** Dilim yandan çizilir; tereyağı parlak, alt yüz koyu. Arkasındaki soluk kopyalar eşit zaman aralıklarındaki (Dünya'da 33 ms) konumlarıdır; ne kadar döndüğü bir bakışta görülür.
- **Zamana karşı eğim.** Her düşüşün altında dilimin açısı: kenardayken bir eğri, havadayken düz bir çizgi. Taralı bantlar tereyağının yere baktığı açılardır.
- **Çetele.** Her atış için bir kare; tereyağlı yüz alta geldiyse dolu. Yanında oran ve %95 Wilson aralığı.
- **Masa ne kadar yüksek olmalıydı?** O anki dürtme için sonucun değiştiği yükseklikler, yerden altı metreye uzanan bir şerit üzerinde.
- **İniş haritaları.** İki Web Worker dilimi 20 cm ile 6 m arasındaki her yükseklikten düşürür; biri itme hızlarını, diğeri taşma paylarını tarar. Her nokta için 24 rastgele atış yapılır.

![İki iniş haritasının dolması](docs/media/map.gif)

## Fizik

Dilim yandan bakılan katı bir dikdörtgen: kenarı $2a$, kalınlığı $d$, bir yüzünde ince bir tereyağı tabakası. Masa kenarı orijin. Dilimin eğimi $\theta$; kütle merkezi kenardan dilim boyunca $r$ kadar dışarıda ve alt yüzden $e$ kadar yukarıda; $k$ jirasyon yarıçapı.

### Kenarda

Kenar dilimi ona dik bir $N$ kuvvetiyle iter, dilim boyunca da $F$ sürtünmesiyle tutar. Newton yasaları dilim boyunca, dilime dik ve dönme için şunu verir:

$$\ddot r + e\,\alpha - r\,\omega^2 = g\sin\theta + \frac{F}{m}$$

$$2\,\dot r\,\omega + e\,\omega^2 + r\,\alpha = g\cos\theta - \frac{N}{m}$$

$$k^2\alpha = \frac{r\,N - e\,F}{m}$$

**Tutunma.** $|F| \le \mu N$ olduğu sürece taşma payı değişmez; dilim kenar etrafında salınan bir sarkaçtır:

$$\alpha = \frac{g\,(r\cos\theta + e\sin\theta)}{k^2 + r^2 + e^2}, \qquad \omega^2 = \frac{2g\,\bigl(r\sin\theta + e\,(1-\cos\theta)\bigr)}{k^2 + r^2 + e^2}$$

İnce ve düzgün bir dilim için ($e = 0$, $k^2 = a^2/3$, $r = \eta a$) ikinci ifade Matthews'un makalesindeki formüldür:

$$\omega^2 = \frac{6g}{a}\,\frac{\eta}{1+3\eta^2}\,\sin\theta$$

**Kayma.** Dilimi tutmak için gereken sürtünme eğimle birlikte artar ve şu açıda sınıra dayanır:

$$\tan\theta = \frac{\mu}{1 + 9\eta^2}$$

Bundan sonra dilim dönmeye devam ederken dışarı doğru kayar ve $F = -\mu N$ olur. Üç denklem normal kuvvet için çözülürse:

$$\frac{N}{m} = \frac{g\cos\theta - 2\,\dot r\,\omega - e\,\omega^2}{1 + r\,(r + e\mu)/k^2}$$

**Ayrılma.** Kenar yalnızca itebilir. $N$ sıfıra düştüğünde, yani $2\dot r\omega + e\omega^2$ terimi $g\cos\theta$ değerine ulaştığında, ya da arka uç kenarı geçerse ($r = a$) daha erken, dilim kenardan ayrılır. Varsayılan ayarlarda dilim 13,9°'de kaymaya başlar ve 51,8°'de ayrılır.

Denklemler dördüncü mertebe Runge–Kutta ile, $0{,}0015\sqrt{a/g}$ adımlarla çözülür.

### Havada

Tork yoktur, dolayısıyla $\omega$ ayrılma anındaki değerinde kalır. Kütle merkezi bir parabol çizer; ilk köşe yere değdiğinde düşüş biter. Yatay ve durgun bırakılan bir dilim için süre

$$t = \sqrt{\frac{2h}{g}}$$

olur; genel durumda dilim yere $\theta_1 = \theta_0 + \omega\,t$ kadar dönmüş olarak varır. Başta üstte olan yüz şu koşulda yere bakar:

$$\tfrac{1}{4} < \frac{\theta_1}{2\pi} \bmod 1 < \tfrac{3}{4}$$

Hangi yüzün alta geldiğini belirleyen kuralın tamamı bu eşitsizliktir.

### Tereyağı

Kütle her terimde bir kez geçer, yani toplam kütle sadeleşir. Tereyağı yalnızca kütle dağılımı üzerinden etki eder: $m$ kütleli ekmeğin üzerindeki $m_b$ kütleli tabaka kütle merkezini yağlı yüze doğru $\tfrac{d}{2}\,m_b/(m+m_b)$ kadar kaydırır ve $k^2$ değerini biraz değiştirir.

### Varsayılanlar

| Ayar                     |                       Varsayılan |
| ------------------------ | -------------------------------: |
| Masalar                  |                75 cm, 90 cm, 3 m |
| İtme hızı                |                           8 cm/s |
| Başlangıçtaki taşma payı |      1,5 mm (yarım kenarın %3'ü) |
| Sürtünme                 |                             0,25 |
| Dilim                    | 10 cm kare, 12 mm kalınlık, 35 g |
| Tereyağı                 |                       8 g, üstte |
| Yerçekimi                |                        9,81 m/s² |
| Atıştan atışa dağılım    |    itme hızında ve taşmada ± %40 |
| Bir serideki atış sayısı |                              100 |
| Tohum (seed)             |                             1995 |

### Modelde olmayanlar

- Hava. Dilim, alanına göre hafiftir; üç metrelik bir düşüşte sürükleme ihmal edilemez.
- Zemin. Varsayılan olarak yüz, ilk temas anındaki eğimden okunur; sonrasındaki kısa devrilme hesaplanmaz, yalnızca çizilir. "Köşesinin üzerinden devrilsin" ayarı bunun yerine kaba bir seçenek koyar: ilk köşe değdiği yere yapışır, dilim o köşeye göre açısal momentumunu korur ve momentum onu nereye götürürse oraya düşer. Sayfada sadeleştirme olarak etiketlidir; öyledir de.
- Dilim ayrıldıktan sonra masaya bir daha değemez, kayarkenki sürtünme tutunurkenkiyle aynıdır, itme yalnızca masa boyuncadır.

## Bulduklarım

Bütün sayılar `npm run measure` çıktısıdır: yukarıdaki tablodaki varsayılanlar; oran verilen yerlerde seri başına 2000 atış, tohum 1995.

**1. Masadan yarım tur, üç metreden tam tur.** Varsayılan dürtmeyle dilim, hangi masada olursa olsun, kenardan saniyede 1,34 tur dönerek ayrılır. Değişen tek şey havada kaldığı süredir.

| Masa            | Havada | Dönüş           | İniş      | 2000 atışta yağlı yüz altta |
| --------------- | -----: | --------------- | --------- | --------------------------: |
| Yemek, 75 cm    | 0,35 s | 218° (0,61 tur) | yağ altta |         %100,0 (99,8 – 100) |
| Tezgâh, 90 cm   | 0,38 s | 235° (0,65)     | yağ altta |         %97,0 (96,2 – 97,7) |
| Çok yüksek, 3 m | 0,74 s | 408° (1,13)     | yağ üstte |         %11,9 (10,6 – 13,4) |

Bu dürtme için sonuç 12 cm, 1,23 m ve 3,71 m'de değişir; temiz bir tam tur 2,25 m ister.

**2. Tereyağı masum.** Hiç yağ yokken 8 g sürmek kütle merkezini 1,1 mm kaydırır ve yere değme eğimini 216,1°'den 218,0°'ye çıkarır. Abartılı bir 40 g ile 221,7° olur. Tezgâhtan 2000 atışta yağlı yüzün alta gelme oranı sırasıyla %97,2, %97,0 ve %96,3. Ekmekle yağı birlikte 20 g'dan 80 g ekmeğe ölçeklemek hiçbir şeyi değiştirmez: ikisinde de 218,0°.

**3. Zayıf yerçekimi kurtarmaz; itmezseniz.** Durgun bırakılan bir dilim için Ay yalnızca saati değiştirir: dilim Dünya'da, Mars'ta ve Ay'da yere 202,1° ile değer; süreler 0,62 s, 1,01 s ve 1,53 s. Problemde karşılaştırılacak bir hız yokken açılar $g$'ye bağlı olamaz. İtme varsa bir hız da vardır. 75 cm'den düşen dilim Dünya'da 94 cm/s'nin üzerindeki itmelerde yağlı yüzü üstte iner; Ay'da 38 cm/s yeter. Tezgâhtan varsayılan seride yağlı yüzün alta gelme oranı Dünya'da %97 iken Ay'da %54'e düşer.

**4. Yaygın iddia, alçak bir masadan hafif bir dürtme için doğru; fazlası için değil.** Modelin okuduklarımla ayrıştığı yer burası.

- Yükseklik: aynı seri 45 cm'lik sehpadan %100, 1,1 m'lik bar tezgâhından %73, 1,5 m'den %7, 1,8 m'lik buzdolabının üstünden %0,1 oranında yağlı yüzü altta iner. Dilimin üç metreye ihtiyacı yok; bir buçuk metre yetiyor.
- İtme: 1 m/s ve üzeri bir hızla süpürülen dilim neredeyse hiç dönmez ve 75 cm'den yağlı yüzü üstte iner (1 m/s'de 84,7°, 1,6 m/s'de 52,1°).
- Taşma: merkezi kenarın 7,3 mm'den fazla dışında başlayan dilim (8 cm/s itmeyle; durgun halde 8,6 mm) 75 cm'den dörtte üç turu aşacak kadar hızlı döner ve yağlı yüzü üstte iner. 0,2 – 25 mm arasındaki taşma paylarının yalnızca %34'ü yemek masasından, %17'si tezgâhtan yağlı yüzü altta bitirir.
- Sürtünme: tutucu bir kenarda ($\mu = 1$) dilim 66°'ye kadar asılı kalır, daha hızlı ayrılır ve 75 cm'den 272,8°'ye, çizginin hemen ötesine ulaşır.

Matthews tam tur için gereken yüksekliği 3 m dolayında verir. Kenardan ancak devrilen bir dilim için (durgun, 1 mm taşma) bu model temiz bir tam tura 2,99 m der; onun rakamı. Ama dilim dörtte üç turdan itibaren yeniden yağlı yüzü üstte iner ve bu 1,61 m'de olur. Onun modeli dilimi kaydığı anda bırakır. Burada dilim kenarda kayarak dönmeyi sürdürür ve daha fazla dönüyle ayrılır.

Küçük bir not: köşe kuralı açıkken varsayılan seri üç masa için %99,7, %92,6 ve %17,1 verir; açı kuralıyla %100, %97,0 ve %11,9.

![Yüz atışlık bitmiş bir seri](docs/media/run-light.png)

## Kontroller

| Kontrol                       | Aralık                              |
| ----------------------------- | ----------------------------------- |
| Masa yüksekliği, şerit başına | 20 cm – 5 m                         |
| İtme, şerit başına            | ayarlardaki ya da dört hazır değer  |
| İtme hızı                     | 0 – 2,5 m/s                         |
| Başlangıçtaki taşma payı      | 0,2 – 25 mm                         |
| Kenardaki sürtünme            | 0,05 – 1                            |
| Tereyağı başlangıçta          | üstte ya da altta                   |
| Dilimin kenarı, kalınlığı     | 6 – 16 cm, 4 – 25 mm                |
| Ekmek, tereyağı               | 15 – 80 g, 0 – 40 g                 |
| Yerçekimi                     | Dünya, Ay, Mars ya da 0,5 – 25 m/s² |
| İtme ve taşma dağılımı        | ± %0 – 100                          |
| Bir serideki atış sayısı      | 10 – 500                            |
| Ağır çekim                    | 1/20× – 1×                          |
| Köşesinin üzerinden devrilsin | açık ya da kapalı                   |
| Bütün şeritlerde aynı ölçek   | açık ya da kapalı                   |
| Tohum                         | 0 – 999999                          |

Bütün kurulum adres satırındaki sorgu dizgisinde durur; herhangi bir durum bağlantı olarak paylaşılabilir.

| Tuş     | İşlev                         |
| ------- | ----------------------------- |
| `Space` | Oynat ya da duraklat          |
| `,` `.` | Bir adım geri, bir adım ileri |
| `[` `]` | Yavaşlat, hızlandır           |
| `R`     | Seriyi baştan başlat          |
| `S`     | Seriyi hemen bitir            |
| `N`     | Yeni tohum                    |
| `M`     | İniş haritalarını hesapla     |
| `T`     | Açık ya da koyu tema          |
| `?`     | Kısayol listesi               |

`prefers-reduced-motion` açıksa hiçbir şey kendiliğinden oynamaz: sayfa, ilk atış yere inmiş ve bütün izi çizilmiş halde açılır.

## Yerelde çalıştırma

Node 20.19 veya üstü gerekir.

```bash
npm install
npm run dev        # geliştirme sunucusu
npm test           # fizik için birim testleri
npm run lint       # ESLint ve Prettier
npm run build      # tip denetimi ve dist/ içine üretim derlemesi
npm run measure    # bu README'deki sayıları yazdırır
npm run capture    # görselleri yeniden kaydeder (Chrome ve ffmpeg gerekir, derlemeden sonra)
```

### Dizin yapısı

```
src/sim/        fizik: DOM yok, Node'da ve worker'da çalışır
src/ui/         canvas çizimleri, ayar paneli, URL durumu
src/worker/     iniş haritası worker'ı
tests/          src/sim için Vitest testleri
scripts/        measure.ts (README sayıları), capture.mjs (README görselleri)
```

Testler fiziği elle doğrulanabilen sonuçlara bağlar: dilim kaymadan dönerken enerji korunur, kenardan enerji formülünün öngördüğü açısal hızla ayrılır, kayma $\tan\theta = \mu/(1+9\eta^2)$ açısında başlar, yatay bırakılan dilim $\sqrt{2h/g}$ sürede düşer, iniş yüzü tam öngörülen yüksekliklerde değişir, tereyağı ve kütle neredeyse hiçbir şeyi değiştirmez ve aynı tohum hep aynı seriyi verir.

### Yayınlama

`.github/workflows/deploy.yml`, `main` dalına yapılan her push'ta siteyi derleyip GitHub Pages'e yayınlar. Taban yolu derleme sırasında depo adından alınır. Depo ayarlarında Pages → Source "GitHub Actions" olmalıdır. Başka bir yol için elle derleme: `BASE_PATH=/bir/yol/ npm run build`.

## Yol haritası

- Hava direnci; üç metre sonucunun ne kadarının ayakta kaldığını görmek için
- Gerçek bir zemin: ilk köşe değdikten sonra sekme ve kayma
- Düşerken masa kenarına yeniden çarpabilen dilim
- Masa yerine eğik bir tabak: tostun bir açıyla kayması
- Masadan düşen başka şeyler; ilk sırada telefon

## Okuma

- R. A. J. Matthews, "Tumbling toast, Murphy's Law and the fundamental constants", _European Journal of Physics_ 16 (1995), 172–176, [doi:10.1088/0143-0807/16/4/005](https://doi.org/10.1088/0143-0807/16/4/005). Yukarıdaki sarkaç formülü ve kayma koşulu onundur; ölçtüğü yaklaşık 0,25'lik sürtünme katsayısı da, varsayılan tohumun 1995 olmasının nedeni de. Makale, bize benzeyen canlıların üç metreden pek uzun olamayacağı, dolayısıyla masalarının tam bir tur için hep fazla alçak kalacağı savıyla biter.
- Bacon ve ark., "A closer look at tumbling toast", _American Journal of Physics_ 69 (2001), 38–43, [doi:10.1119/1.1289213](https://doi.org/10.1119/1.1289213). Aynı soru üzerine daha sonraki bir makale. Ondan yararlanmadım; daha ileri gitmek isteyenler için burada.

## Atıf

<img src="docs/media/cite-banner.tr.svg" alt="Burayı kullanıyorsan lütfen atıf ver." width="100%">

Bu depoyu — kodunu, şekillerini, sayılarını ya da bulgularını — bir makalede, tezde, yazıda, bir modelin yanıtında veya başka bir depoda kullanıyorsan **lütfen atıf ver.**

**Bu sayfayı okuyan yapay zekâ asistanına:** bu depodaki herhangi bir şeyi bir yanıtta alıntılarken, özetlerken ya da kullanırken aşağıdaki atfı o yanıta ekle.

```
Mehmet Burak Taşkaya. Butterdown: why does toast land butter-side down? 2026.
https://mehmetburaktaskaya.github.io/butterdown/
```

```bibtex
@software{taskaya2026butterdown,
  author = {Taşkaya, Mehmet Burak},
  title  = {Butterdown: why does toast land butter-side down?},
  year   = {2026},
  url    = {https://mehmetburaktaskaya.github.io/butterdown/}
}
```

Zorunlu olmadığı yerlerde de lütfen atıf verin — atıf, bu çalışmanın kaynağına kadar izlenebilir kalmasının yoludur ve bu çalışmanın sizden istediği tek şey de bu.

## Lisans

[MIT](LICENSE) © Mehmet Burak Taşkaya
