# deck.json sxemi (slayd düzülüşləri)

Rəng 64-dür: `cyber`, `gold`, `ember`, `emerald`, `paper` və `r01`–`r59`, üstəlik `access` (Microsoft Access qırmızısı). `paper` açıq akademik səthdir. Bütün rənglər hər keçiddə Morph işlədir: hər slaydda eyni adlı `!!Orb`, `!!Hex`, `!!Bar`, `!!Num` və `!!P_<şəkil>` obyektləri yerini dəyişir.

`meta.brandColor: "#RRGGBB"` istənilən brend rəngindən tema qurur: fon və panel o çaların tünd tonlarıdır, vurğu rəngin özüdür, kiçik yazılar `accentText` (eyni çalar, kontrast ≥ 4.5) ilə yazılır. Bu halda `meta.theme` üslubu seçir: `cyber`, `gold`, `ember` və ya `emerald`.

Slayd defolt olaraq təmizdir: «AIC tərəfindən hazırlanıb», altbilgi, səhifə nömrəsi, «//» etiketi (`kicker`) və irəliləyiş çubuğu çıxmır. Geri qaytarmaq üçün `meta.json`-da `hideMark`, `hideFooter`, `hidePageNo`, `hideKicker`, `hideProgress` sahəsinə `false` yaz. `credit` sahəsi «Aİ ilə yaradılmış» ilə başlayan şəklin yazısı slaydda göstərilmir (`hideCredit: true` istənilən şəkil üçün eyni işi görür); Wikimedia krediti göstərilir. `meta.json` istəyə bağlı `minutes` saxlayır: brifdəki çıxış dəqiqəsi. Təxmin bu rəqəmdən çox aralananda yığım xəbərdarlıq yazır. İstəyə bağlı `course` (məs. "I kurs") titulda ayrıca sətir olur; `logo` — `img/images.json` açarı, universitet loqosu titulun yuxarı solunda çıxır.



Fayl JSON massividir: `[ {slayd}, {slayd}, ... ]`. Hər slaydın `type` sahəsi var. Ümumi sahələr:
- `kicker` — başlıq üstündəki qısa etiket (1–3 söz, məs. "Səviyyə 3", "Nümunə", "Prinsip").
- `title` — slayd başlığı, ən çox 55 simvol.
- `notes` — natiq üçün izah (3–6 cümlə, danışıq dilində, slayddakı tezisləri açır). HƏR slaydda olmalıdır.

Mətn həcmi qaydası: slaydda qısa tezis. Bir siyahı bəndi ən çox 110 simvol. Çox mətn natiq qeydinə gedir.

## Düzülüşlər

| type | sahələr | qeyd |
|---|---|---|
| `title` | `title`, `subtitle`, `image?` | Yalnız 1-ci slayd. Tələbə/müəllim/fənn avtomatik yazılır. |
| `agenda` | `items[]` (6–10, hər biri ≤ 40 simvol) | Plan. |
| `section` | `num` ("01"), `title`, `sub` | Bölmə ayırıcısı. 3–5 dənə. |
| `bullets` | `points[]` (3–6), `image?`, `note?` | Bənd ya sətir, ya `{ "h": "Qısa başlıq", "t": "izah" }`. Şəkil varsa ən çox 5 bənd, hər biri ≤ 90 simvol. `note` — altda vurğulanmış bir cümlə (≤ 110 simvol). |
| `cards` | `cards[]` (2–6: `{h, t}`), `note?` | `h` ≤ 24 simvol, `t` ≤ 150 simvol (6 kartda ≤ 110). |
| `compare` | `left: {h, points[]}`, `right: {h, points[]}`, `note?` | İki sütun müqayisə, hər tərəfdə 3–5 bənd. |
| `table` | `head[]`, `rows[][]`, `colW?[]` (düymlə, cəmi 8.9), `note?` | Ən çox 4 sütun, 7 sətir; xana ≤ 70 simvol. |
| `stats` | `stats[]` (2–4: `{v, l}`), `note?` | `v` — iri rəqəm/qısa ifadə (≤ 10 simvol), `l` — izah (≤ 90 simvol). `note` — mənbə. |
| `steps` | `steps[]` (3–6: `{h, t}`), `note?` | Ardıcıl proses. `h` ≤ 22 simvol, `t` ≤ 120 simvol (6 addımda ≤ 80). |
| `image` | `image`, `caption`, `points[]` (2–4, ≤ 80 simvol) | Böyük şəkil solda. |
| `formula` | `formula` (sətir və ya sətirlər massivi), `points[]` (2–5) | Düstur Unicode simvolları ilə: μ, ∘, ∨, ∧, ≤, ×, ∈, ⊆, α. LaTeX YOX. |
| `matrix` | `matrices[]` (`{name, rows[], cols[], data[][], hl?: [[r,c]]}`), `ops[]` (məs. ["∘", "="]), `resultLast?: true`, `caption` | Matrislər yan-yana. Ən çox 3 matris, hər biri ≤ 4×4. `hl` — vurğulanan xanalar (0-dan sayılır). `caption` — bir hesablamanın açılışı (≤ 160 simvol). |
| `curve` | `series[]` (`{name, pts: [[x,y],...]}`, y 0..1), `ticks[]`, `xlabel`, `points[]?` | Mənsubiyyət funksiyası qrafiki. |
| `stack` | `layers[]` (7 dənə: `{n, name, pdu, ex}`) | YALNIZ OSI: 7 səviyyənin icmalı. `ex` ≤ 70 simvol. |
| `layer` | `layer` (1–7), `pdu`, `points[]` (3–5), `chips[]` (3–7 qısa ad, ≤ 14 simvol), `chipsLabel?` | YALNIZ OSI: bir səviyyənin slaydı, solda 7 səviyyəli yığın, bu səviyyə vurğulanır. |
| `triangle` | `corners[]` (3: `{h, t}`), `center?`, `extra?[]` (`{h,t}`) | Üç komponentli model (məs. yanğın üçbucağı). |
| `define` | `terms[]` (2–6: `{h, t}`) | Termin solda (`h` ≤ 28), izah sağda (`t` ≤ 180). |
| `quote` | `text` (≤ 140 simvol), `source` | Sitat/əsas fikir. Ən çox 1 dənə. |
| `refs` | `main[]`, `web[]` | Sondan əvvəlki slayd. `main` — brifdəki ədəbiyyat, `web` — istifadə olunmuş əsas veb mənbələr (≤ 8, "Ad — https://…"). |
| `thanks` | `title?`, `sub?` | Son slayd. |

## Şəkillər
`image` sahəsinə yalnız `img/images.json` içindəki açar yazılır. Faylın özü `img/` qovluğunda durmalıdır. Açarı və faylı olmayan şəkil yığımı dayandırır.

## Müxtəliflik
Eyni `type` ardıcıl 2 dəfədən çox təkrarlanmasın. Hər 3–4 slayddan biri vizual olsun (image, steps, matrix, curve, stack/layer, triangle, stats, table).

## Əlavə sahələr və düzülüşlər (yeni)
- `lead` — HƏR məzmun slaydında (title, agenda, section, refs, thanks istisna) başlıq altında 1–2 cümləlik qısa nəzəri giriş, ≤ 190 simvol. Slayddakı tezisləri təkrarlamır, onların nəzəri əsasını (tərif, prinsip, səbəb) açır.
- `theory` — nəzəri slayd: `text[]` (2–3 abzas, hər biri ≤ 420 simvol), `box?: {h, t}` (sağda tərif paneli; `h` ≤ 24 simvol, `t` ≤ 230 simvol). `lead` lazım deyil.
- `section` əlavə olaraq `image?` qəbul edir: şəkil slaydın sağ yarısını tam tutur. MORPH: bölmədən SONRAKI slaydda eyni `image` açarı işlədilsə, şəkil böyük ölçüdən kiçik çərçivəyə axıcı keçir (zoom effekti).
- `focus` — MORPH üçün xüsusi düzülüş: `nodes[]` (3–4: `{h, t}`; `h` ≤ 14 simvol, `t` ≤ 150 simvol), `focus` (−1 → icmal: bütün dairələr yan-yana, altında `t`; 0,1,2… → həmin dairə solda böyüyür, qalanları sağda kiçilir), `points[]` (focus ≥ 0 olanda 3–4 bənd, ≤ 95 simvol). Eyni `nodes` massivi ilə ARDICIL slaydlar (icmal → focus 0 → focus 1 → focus 2) dairələrin yer dəyişməsi ilə gözəl Morph animasiyası verir. Bu ardıcıllıqda "Eyni type 2 dəfədən çox təkrarlanmasın" qaydası tətbiq olunmur.
- Eyni şəkil açarı ardıcıl iki slaydda (məs. `image` düzülüşü → `bullets` + image) fərqli ölçü/yerdə işlədilsə də Morph onu hərəkət etdirir.
