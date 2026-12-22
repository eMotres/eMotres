# Stores the Revolut SANDBOX secret key on this PC, encrypted for this Windows
# user (DPAPI), so shop-service/dev_stack.py --revolut-sandbox can use it.
# The key is typed hidden, checked against Revolut's sandbox, never printed.
# The production key does not go here: it belongs in /etc/motres/shop.env.
$ErrorActionPreference = 'Stop'
$secure = Read-Host -AsSecureString 'Revolut SANDBOX secret key (hidden), then Enter'
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr).Trim() }
finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
if (-not $key) { Write-Host 'NOT SAVED: nothing was entered.'; exit 1 }
if ($key -match '\s') { Write-Host 'NOT SAVED: there is a space or a line break inside. Copy the key again.'; exit 1 }
# A UUID is an id or some other service's key: do not send it to Revolut.
if ($key -match '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$') { Write-Host 'NOT SAVED: this is an id or a key of another service. The Revolut secret key starts with sk_'; exit 1 }
if ($key.StartsWith('pk_')) { Write-Host 'NOT SAVED: this is the PUBLIC key. The SECRET key is needed.'; exit 1 }

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
try {
    $null = Invoke-RestMethod -Uri 'https://sandbox-merchant.revolut.com/api/orders?limit=1' -TimeoutSec 30 -Headers @{
        Authorization = "Bearer $key"; 'Revolut-Api-Version' = '2026-10-06'; Accept = 'application/json'
    }
} catch {
    $code = $null
    if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
    if ($code -eq 401) { Write-Host 'NOT SAVED: Revolut sandbox does not know this key (401). Is it the sandbox secret key of the Merchant API?' }
    elseif ($code) { Write-Host "NOT SAVED: Revolut sandbox answered $code." }
    else { Write-Host 'NOT SAVED: Revolut sandbox could not be reached.' }
    exit 1
}

$dir = Join-Path $env:LOCALAPPDATA 'MOTRES\secrets'
if (-not (Test-Path $dir)) { $null = New-Item -ItemType Directory -Path $dir }
$clean = ConvertTo-SecureString $key -AsPlainText -Force
$key = $null
Set-Content -Path (Join-Path $dir 'revolut_sandbox.dpapi') -Value (ConvertFrom-SecureString $clean) -NoNewline -Encoding ascii
Write-Host 'OK: Revolut sandbox accepted the key and it is saved.'
