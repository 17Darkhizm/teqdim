# Təqdim — 20 yenilik (2026-12-02)

Branch: `tekmil/20-yenilik`. Canlı sayta yüklənməyib. Hesab və ödəniş əlavə edilməyib. Süni intellekt canlı saytda işlək göstərilmir.

1. **Buraxılış işi** növü: örtük qeydi, yekun cümləsi və server sxemi `defense` qəbul edir.
2. **Boş şablon** `.teqdim.json` kimi yüklənir. Fakt, ad və mənbə uydurulmur.
3. **Sitat yoxlaması:** material varsa, dırnaq içi mətn ya mənbəyə bağlanır, ya da bağlanan səhifədə axtarılır.
4. **Faiz və il** materiallı təqdimatda istinadsız qalanda Son baxış xəbərdar edir. Üz qabığı sayılmır.
5. **Eyni başlıq** ardıcıl görünən slaydlarda qeyd olunur.
6. **Eyni mətn** ardıcıl görünən slaydlarda qeyd olunur.
7. **Böyük hərfli başlıq** qeyd olunur.
8. **Bağlanış** dörd və daha çox slaydda yekun, müzakirə və ya təşəkkür yoxdursa qeyd olunur.
9. **Seminar sualları** sayılır; sual yoxdursa qeyd çıxır.
10. **Müəssisə və müəllim** buraxılış və kurs işində boşdursa qeyd çıxır. İxrac dayanmır.
11. **Artıq boşluq** cari slaydın başlığında və mətnində bir addımda yığışdırılır.
12. **Çıxış qeydinin giriş cümləsi** yalnız qeyd boşdursa yazılır.
13. **Bu slayddan sona qədər** təxmini saniyə redaktorda görünür.
14. **Təqdimatda qalan vaxt** alt sırada görünür.
15. **Natiq qeydi** təqdimatda N ilə açılır. Ekran paylaşımında qeydin görünəcəyi yazılıb.
16. **İki vərəq:** başqa vərəq qaralamanı yazanda bu vərəq yazmağı dayandırır.
17. **Son dizayn** yeni boş işdə yadda qalır. Saxlanmış qaralama öz dizaynını saxlayır.
18. **İlk ekranda dörd dizayn.** Seçilmiş dizayn siyahıdan kənardadırsa, o da qalır. Hamısı qalereyadadır.
19. **Səhifə başlığı** mövzunu göstərir.
20. **Canlı sayt** (`*.pages.dev`) AI panelində `Baslat.cmd` demir: süni intellekt orada işləmir.

Yoxlama: `scripts/check-refine.mjs`. Brauzer yoxlaması bu fayldan ayrı qeyd olunur.

## Davamı, eyni gün

- Boş təqdimat buraxılış, kurs işi və layihə üçün şablonla eyni skeleti açır. Seminar iki slayd qalır.
- Son baxışın çıxış qeydləri slayd siyahısındakı “Yoxlanmalı” süzgəcinə də düşür.
- Buraxılış və kurs işində müəssisə, müəllim və qrup sahələri açıq gəlir.
- `*.pages.dev` ünvanında ilk ekran və bələdçi də süni intellektin orada işləmədiyini yazır.
