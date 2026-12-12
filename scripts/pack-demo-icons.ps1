# Copy the original 128px cells without resampling. This is a maintainer task
# when the demo selections change. Serving the examples needs no build step.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$icons = Join-Path $root 'assets/icons'
$out = Join-Path $root 'assets/game/icons'
[void][System.IO.Directory]::CreateDirectory($out)
$source = [System.IO.File]::ReadAllText((Join-Path $icons 'manifest.mjs'))
$manifest = ($source.Split(@('export default '), [StringSplitOptions]::None)[1].Trim().TrimEnd(';') | ConvertFrom-Json)
$index = @{}
foreach ($sheet in $manifest.sheets) {
    foreach ($icon in $sheet.icons) { $index[$icon.icon_id] = @($sheet.sheet_id, $icon) }
}

$common = @{}
$extras = @{}
$examples = Join-Path $root 'examples'
$files = @(Get-ChildItem -LiteralPath $examples -Filter '*.html' -File) +
    @(Get-ChildItem -LiteralPath (Join-Path $examples 'shared') -Filter '*.js' -File)
foreach ($file in $files) {
    if ($file.Name -eq 'icon-browser.html') { continue }
    $group = if ($file.Name -eq 'trees.html') { $extras } else { $common }
    foreach ($ref in [regex]::Matches([System.IO.File]::ReadAllText($file.FullName), '\bico-\d{4}\b')) {
        $group[$ref.Value] = $true
    }
}
foreach ($id in $common.Keys) { $extras.Remove($id) }

function Export-DemoSheet($name, $selection) {
    $ids = @($selection.Keys | Sort-Object)
    $rows = [int][Math]::Ceiling($ids.Count / 8)
    $target = [System.Drawing.Bitmap]::new(1024, $rows * 128)
    $draw = [System.Drawing.Graphics]::FromImage($target)
    $draw.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
    $plates = @{}
    $records = @()
    try {
        for ($i = 0; $i -lt $ids.Count; $i++) {
            $id = $ids[$i]
            if (!$index.ContainsKey($id)) { throw "Unknown demo icon $id" }
            $sheet, $icon = $index[$id]
            if (!$plates.ContainsKey($sheet)) {
                $plates[$sheet] = [System.Drawing.Bitmap]::new((Join-Path $icons "$sheet.png"))
            }
            $cell = [ordered]@{ row = [int][Math]::Floor($i / 8); column = $i % 8 }
            $rect = [System.Drawing.Rectangle]::new(128 * $icon.cell.column, 128 * $icon.cell.row, 128, 128)
            $crop = $plates[$sheet].Clone($rect, $plates[$sheet].PixelFormat)
            $draw.DrawImageUnscaled($crop, 128 * $cell.column, 128 * $cell.row)
            $crop.Dispose()
            $records += [ordered]@{ icon_id = $id; slug = $icon.slug; name = $icon.name; cell = $cell }
        }
        $target.Save((Join-Path $out "$name.png"), [System.Drawing.Imaging.ImageFormat]::Png)
    } finally {
        foreach ($plate in $plates.Values) { $plate.Dispose() }
        $draw.Dispose()
        $target.Dispose()
    }
    return [ordered]@{ sheet_id = $name; icons = $records }
}
$sheets = @((Export-DemoSheet 'common' $common), (Export-DemoSheet 'talents' $extras))
$json = [ordered]@{ sheets = $sheets } | ConvertTo-Json -Depth 10 -Compress
[System.IO.File]::WriteAllText((Join-Path $out 'manifest.mjs'), "export default $json;" + [char]10, [System.Text.UTF8Encoding]::new($false))
