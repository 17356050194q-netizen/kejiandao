# Requires JDK 17, Android SDK 35, Node 22+ and npm ci.
# Existing build servers can pass KJD_KEYSTORE and KJD_STOREPASS instead.
[CmdletBinding()]
param([switch]$Offline, [switch]$InstalledGradle)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
$oldPath = $env:KJD_KEYSTORE
$oldSecret = $env:KJD_STOREPASS
try {
    $store = Join-Path $root '.signing'
    if (!$env:KJD_KEYSTORE -and !$env:KJD_STOREPASS) {
        if ([Environment]::OSVersion.Platform -ne [PlatformID]::Win32NT) { throw 'Provide KJD_KEYSTORE and KJD_STOREPASS for a non-Windows build.' }
        $null = New-Item -ItemType Directory -Force -Path $store
        $env:KJD_KEYSTORE = Join-Path $store 'kejiandao.p12'
        $secretPath = Join-Path $store 'windows-user.dpapi'
        if (!(Test-Path -LiteralPath $env:KJD_KEYSTORE)) {
            if (Test-Path -LiteralPath $secretPath) { throw 'Signing key missing. Restore it from backup instead of replacing it.' }
            $bytes = New-Object byte[] 32
            $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
            try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
            $env:KJD_STOREPASS = [Convert]::ToBase64String($bytes)
            $secret = ConvertTo-SecureString -String $env:KJD_STOREPASS -AsPlainText -Force
            & keytool -genkeypair -alias kejiandao -keyalg RSA -keysize 3072 -validity 12000 -dname 'CN=Kejiandao Local Release, OU=Android, O=Kejiandao, C=CN' -keystore $env:KJD_KEYSTORE -storetype PKCS12 -storepass:env KJD_STOREPASS -keypass:env KJD_STOREPASS
            if ($LASTEXITCODE -ne 0) { throw 'Could not create the Android signing key.' }
            ConvertFrom-SecureString -SecureString $secret | Set-Content -Encoding ascii -LiteralPath $secretPath
        } else {
            if (!(Test-Path -LiteralPath $secretPath)) { throw 'Restore the signing password from your secure backup first.' }
            $secret = ConvertTo-SecureString -String (Get-Content -LiteralPath $secretPath -Raw).Trim()
            $env:KJD_STOREPASS = [System.Net.NetworkCredential]::new('', $secret).Password
        }
    }
    if (!$env:KJD_KEYSTORE -or !$env:KJD_STOREPASS -or !(Test-Path -LiteralPath $env:KJD_KEYSTORE)) {throw 'Check KJD_KEYSTORE and KJD_STOREPASS.'}
    $gradleArgs = @(':app:assembleGeneralRelease', ':app:assembleNcpuRelease', '--console=plain')
    if ($Offline) { $gradleArgs += '--offline' }
    $exe = if ($InstalledGradle) { 'gradle.bat' } else { (Join-Path $root 'gradlew.bat') }
    & $exe @gradleArgs
    if ($LASTEXITCODE -ne 0) { throw 'Gradle release task failed.' }
    $out = Join-Path $root 'output'
    $null = New-Item -ItemType Directory -Path $out -Force
    $digests = @()
    foreach ($flavor in @('general','ncpu')) {
        $folder = Join-Path $root "app/build/outputs/apk/$flavor/release"
        $meta = Get-Content -LiteralPath (Join-Path $folder 'output-metadata.json') -Raw | ConvertFrom-Json
        $apk = Join-Path $folder $meta.elements[0].outputFile
        $version = $meta.elements[0].versionName.Split('-')[0]
        $name = "Kejiandao-$flavor-$version.apk"
        & (Join-Path $env:ANDROID_HOME 'build-tools/35.0.0/apksigner.bat') verify --verbose --print-certs $apk
        if ($LASTEXITCODE -ne 0) {throw "Invalid signature on $flavor"}
        Copy-Item -LiteralPath $apk -Destination (Join-Path $out $name) -Force
        $digests += ((Get-FileHash -Algorithm SHA256 -LiteralPath $apk).Hash.ToLower() + '  ' + $name)
    }
    $digests | Set-Content -LiteralPath (Join-Path $out 'SHA256SUMS.txt') -Encoding ascii
} finally {
    $env:KJD_STOREPASS = $oldSecret
    $env:KJD_KEYSTORE = $oldPath
    Pop-Location
}
