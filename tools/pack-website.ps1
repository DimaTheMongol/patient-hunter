$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
& node (Join-Path $PSScriptRoot 'package.js')
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
$source = Join-Path $root 'output/patient-hunter.space'
$destination = Join-Path $root 'output/patient-hunter.space.zip'
$files = Get-ChildItem -LiteralPath $source -File -Force
Compress-Archive -LiteralPath $files.FullName -DestinationPath $destination -CompressionLevel Optimal -Force
$archive = [System.IO.Compression.ZipFile]::OpenRead($destination)
try {
    if ($archive.Entries.Count -ne $files.Count) { throw 'Website and archive differ' }
    foreach ($file in $files) {
        $entry = $archive.GetEntry($file.Name)
        if (!$entry) { throw "Missing $($file.Name)" }
        $stream = $entry.Open()
        try {
            if ((Get-FileHash -InputStream $stream).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash) { throw "Incorrect file in ZIP: $($file.Name)" }
        } finally { $stream.Dispose() }
    }
} finally { $archive.Dispose() }
Write-Output "Verified $($files.Count) files in $destination"

# GoDaddy Web Hosting (cPanel) needs a hostname check even when a temporary
# address or alias is configured. Keep server configuration out of static builds.
$cpanel = Join-Path $root 'output/Patient Hunter - GoDaddy.zip'
$policy = Join-Path $root 'hosting/godaddy/.htaccess'
Copy-Item -LiteralPath $destination -Destination $cpanel -Force
$archive = [System.IO.Compression.ZipFile]::Open($cpanel, [System.IO.Compression.ZipArchiveMode]::Update)
try {
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $policy, '.htaccess') | Out-Null
} finally { $archive.Dispose() }
$archive = [System.IO.Compression.ZipFile]::OpenRead($cpanel)
try {
    if ($archive.Entries.Count -ne ($files.Count + 1)) { throw 'Unexpected cPanel content' }
    foreach ($file in @($files) + @(Get-Item -LiteralPath $policy -Force)) {
        $stream = $archive.GetEntry($file.Name).Open()
        try {
            if ((Get-FileHash -InputStream $stream).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash) { throw "Incorrect cPanel entry $($file.Name)" }
        } finally { $stream.Dispose() }
    }
    Write-Output "Verified $($archive.Entries.Count) files in $cpanel"
} finally { $archive.Dispose() }

