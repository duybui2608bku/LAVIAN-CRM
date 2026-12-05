Add-Type @"
using System; using System.Runtime.InteropServices;
public class KF { [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y); }
"@
$ws = New-Object -ComObject WScript.Shell
while (-not (Test-Path "$PSScriptRoot\stop.flag")) { $null = $ws.AppActivate("LAVIAN REC - Google Chrome"); [KF]::SetCursorPos(2550, 1430) | Out-Null; Start-Sleep -Milliseconds 1000 }
