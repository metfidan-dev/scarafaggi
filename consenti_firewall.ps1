# Apre la porta del gioco Scarafaggi nel firewall di Windows, solo per la rete locale.
# Uso:  .\consenti_firewall.ps1           (chiede i permessi di amministratore)
#       .\consenti_firewall.ps1 -Remove   (toglie la regola)
param([switch]$Remove, [int]$Port = 8550)

$name = "Scarafaggi gioco (TCP $Port)"
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
    [Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $admin) {
    $argList = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", "`"$PSCommandPath`"", "-Port", $Port)
    if ($Remove) { $argList += "-Remove" }
    Start-Process powershell.exe -Verb RunAs -ArgumentList $argList -Wait
    exit
}

Get-NetFirewallRule -DisplayName $name -ErrorAction SilentlyContinue | Remove-NetFirewallRule
if ($Remove) {
    Write-Host "Regola rimossa: $name"
} else {
    # RemoteAddress LocalSubnet: raggiungibile solo da dispositivi della stessa rete, su qualsiasi profilo
    New-NetFirewallRule -DisplayName $name -Direction Inbound -Action Allow -Protocol TCP `
        -LocalPort $Port -RemoteAddress LocalSubnet -Profile Any | Out-Null
    Write-Host "Regola creata: $name (solo rete locale)"
}
Start-Sleep -Seconds 2
