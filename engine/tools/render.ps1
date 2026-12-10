param([string]$pptx, [string]$outDir)
New-Item -ItemType Directory -Force $outDir | Out-Null
Get-ChildItem $outDir -Filter *.png | Remove-Item -Force
$app = New-Object -ComObject PowerPoint.Application
$p = $app.Presentations.Open($pptx, $true, $false, $false)
$i = 1
foreach ($s in $p.Slides) { $s.Export((Join-Path $outDir ("s{0:D2}.png" -f $i)), "PNG", 1600, 900); $i++ }
try { $p.Close() } catch {}
# İstifadəçinin açıq təqdimatları varsa PowerPoint-i bağlama
try { if ($app.Presentations.Count -eq 0) { $app.Quit() } } catch {}
"rendered $($i-1)"
