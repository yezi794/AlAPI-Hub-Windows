# Windows PowerShell 5.1+ or PowerShell 7 on Windows. No network downloads.
param([switch]$Test)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (!(Test-Path -LiteralPath $csc)) { throw 'Missing .NET Framework x64 compiler.' }
New-Item -ItemType Directory -Force -Path 'out' | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Read-AssetText([string]$name) {
    return [IO.File]::ReadAllText((Join-Path $PSScriptRoot "app\$name"), $utf8).Replace("`r`n", "`n")
}
$doc = Read-AssetText 'index.html'
$css = (Read-AssetText 'style.css') + "`n" + (Read-AssetText 'desktop.css')
$font = [Convert]::ToBase64String([IO.File]::ReadAllBytes("$PSScriptRoot\app\manrope.woff2"))
$css = $css.Replace('url(manrope.woff2)', "url(data:font/woff2;base64,$font)")
$doc = $doc.Replace('<link rel="stylesheet" href="style.css"><link rel="stylesheet" href="desktop.css">', "<style>$css</style>")
$hashes = @()
$sha = [Security.Cryptography.SHA256]::Create()
foreach ($m in [regex]::Matches($doc, '<script src="([a-z]+\.js)"></script>')) {
    $name = $m.Groups[1].Value
    $js = Read-AssetText $name
    if ($js -match '</script') { throw "Unsafe closing tag in $name" }
    $hashes += "'sha256-" + [Convert]::ToBase64String($sha.ComputeHash($utf8.GetBytes($js))) + "'"
    $doc = $doc.Replace($m.Value, "<script>$js</script>")
}
$sha.Dispose()
$policy = "default-src 'none'; script-src " + ($hashes -join " ") + "; style-src 'unsafe-inline'; font-src data:; img-src data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; connect-src 'none'"
$doc = [regex]::Replace($doc,'content="default-src [^"]+"','content="' + $policy + '"')
if ($hashes.Count -ne 12 -or $doc.Contains('script src=') -or $doc.Contains('<link ') -or $doc.Length -gt 950000) {throw "Check embedded resources."}
[IO.File]::WriteAllText("$PSScriptRoot\out\desktop.html",$doc,$utf8)
$png = [IO.File]::ReadAllBytes("$PSScriptRoot\assets\launcher.png")
[byte[]]$head = @(0,0,1,0,1,0,192,192,0,0,1,0,32,0) + [BitConverter]::GetBytes([int]$png.Length) + [BitConverter]::GetBytes([int]22)
[IO.File]::WriteAllBytes("$PSScriptRoot\out\app.ico",[byte[]]($head+$png))
$exe = 'AlAPI-Hub-Windows-2.1.2-x64.exe'
$source = @('src\Program.cs','src\WebView.cs','src\Gateway.cs','src\Transport.cs')
$refs = @('/r:System.Security.dll','/r:System.Web.Extensions.dll','/r:System.Drawing.dll','/r:System.Windows.Forms.dll','/r:Microsoft.CSharp.dll')
& $csc /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 "/out:out\$exe" /win32icon:out\app.ico /resource:out\desktop.html,desktop.html /resource:app\lucide-license.txt,lucide-license.txt /resource:app\manrope-license.txt,manrope-license.txt @refs @source
if ($LASTEXITCODE -ne 0) {throw 'Desktop compilation failed.'}
if ($Test) {
    & $csc /nologo /target:exe /platform:x64 /codepage:65001 /out:out\HostTests.exe /main:AlApi.HostTests @refs @source tests\HostTests.cs
    if ($LASTEXITCODE -ne 0) {throw 'Test compilation failed.'}
    & "$PSScriptRoot\out\HostTests.exe"
    if ($LASTEXITCODE -ne 0) {throw 'Native component tests failed.'}
    $p = Start-Process -FilePath "$PSScriptRoot\out\$exe" -ArgumentList '--self-test' -PassThru -WindowStyle Hidden -Wait -RedirectStandardOutput "$PSScriptRoot\out\smoke.log" -RedirectStandardError "$PSScriptRoot\out\smoke.err"
    Get-Content 'out\smoke.log','out\smoke.err'
    if ($p.ExitCode -ne 0) {throw "WebView test failed, code $($p.ExitCode)"}
    if (Get-Command node.exe -ErrorAction SilentlyContinue) {
        Push-Location 'app'
        try {
            foreach($suite in 'nettest','regression','pooltest','relay') {
                & node.exe "..\tests\$suite.cjs"
                if ($LASTEXITCODE -ne 0) {throw $suite}
            }
        } finally {Pop-Location}
    } else {Write-Warning 'Node 22 missing. Skipped mocked upstream tests.'}
}
Get-FileHash -Algorithm SHA256 -LiteralPath "out\$exe" | Format-List Hash,Path
