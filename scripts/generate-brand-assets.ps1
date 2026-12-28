# Exporta a PNG los dibujos de public/icon.svg y docs/branding/caja-abierta.svg, que son los originales.
# Sólo entiende lo que esos archivos usan: <g transform="translate() rotate() scale()"> y <path>.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationCore, WindowsBase
$publicDir = Join-Path (Split-Path $PSScriptRoot -Parent) 'public'
$inv = [System.Globalization.CultureInfo]::InvariantCulture

function New-Brush([string]$color) {
  return [System.Windows.Media.SolidColorBrush]::new([System.Windows.Media.ColorConverter]::ConvertFromString($color))
}

function Add-Paths($context, $node) {
  foreach ($child in $node.ChildNodes) {
    if ($child.LocalName -eq 'g') {
      $n = [regex]::Matches($child.transform, '-?[\d.]+') | ForEach-Object { [double]::Parse($_.Value, $inv) }
      $context.PushTransform([System.Windows.Media.TranslateTransform]::new($n[0], $n[1]))
      $context.PushTransform([System.Windows.Media.RotateTransform]::new($n[2]))
      $k = if ($n.Count -gt 3) { $n[3] } else { 1 }
      $context.PushTransform([System.Windows.Media.ScaleTransform]::new($k, $k))
      Add-Paths $context $child
      $context.Pop(); $context.Pop(); $context.Pop()
    } elseif ($child.LocalName -eq 'path') {
      $fill = if ($child.fill -ne 'none') { New-Brush $child.fill }
      $pen = if ($child.stroke) { [System.Windows.Media.Pen]::new((New-Brush $child.stroke), [double]::Parse($child.'stroke-width', $inv)) }
      if ($pen) { $pen.LineJoin = 'Round' }
      # F1: el mismo relleno que usa SVG (nonzero).
      $context.DrawGeometry($fill, $pen, [System.Windows.Media.Geometry]::Parse("F1 $($child.d)"))
    }
  }
}

# $scale es la parte del alto que ocupa el dibujo; $background vacío deja transparencia.
# $burnt dibuja encima el fósforo quemado, que icon.svg sólo define.
function Export-Png([string]$source, [string]$name, [int]$width, [int]$height, [double]$scale, [string]$background, [switch]$burnt) {
  $svg = ([xml](Get-Content -Raw (Join-Path $publicDir $source))).DocumentElement
  $box = $svg.viewBox.Split(' ') | ForEach-Object { [double]::Parse($_, $inv) }
  $factor = $height * $scale / $box[3]
  $visual = [System.Windows.Media.DrawingVisual]::new()
  $context = $visual.RenderOpen()
  if ($background) { $context.DrawRectangle((New-Brush $background), $null, [System.Windows.Rect]::new(0, 0, $width, $height)) }
  $context.PushTransform([System.Windows.Media.TranslateTransform]::new(($width - $box[2] * $factor) / 2, ($height - $box[3] * $factor) / 2))
  $context.PushTransform([System.Windows.Media.ScaleTransform]::new($factor, $factor))
  Add-Paths $context $svg
  if ($burnt) { Add-Paths $context $svg.defs }
  $context.Close()
  $bitmap = [System.Windows.Media.Imaging.RenderTargetBitmap]::new($width, $height, 96, 96, [System.Windows.Media.PixelFormats]::Pbgra32)
  $bitmap.Render($visual)
  $encoder = [System.Windows.Media.Imaging.PngBitmapEncoder]::new()
  $encoder.Frames.Add([System.Windows.Media.Imaging.BitmapFrame]::Create($bitmap))
  $stream = [System.IO.File]::Create((Join-Path $publicDir $name))
  try { $encoder.Save($stream) } finally { $stream.Dispose() }
}

Export-Png 'icon.svg' 'icon.png' 256 256 1 ''
# Fondo a sangre y dibujo con margen: el sistema puede recortar estos íconos en círculo.
foreach ($size in 180, 192, 512) {
  Export-Png 'icon.svg' "icons/icon-$size.png" $size $size 0.78 '#062618' -burnt
}
Export-Png '../docs/branding/caja-abierta.svg' 'og-image.png' 1200 630 0.9 '#062618'
