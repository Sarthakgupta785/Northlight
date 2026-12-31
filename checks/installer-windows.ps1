# Goes through the installer's own windows the way a person does, with trial versions only, and takes a picture of each window (never of the rest of the screen).
# First: node tools/installer.mjs trial 0.1.0, and with PLANNER_TRIAL_NAME="Trial Two": node tools/installer.mjs trial 0.1.3
# Afterwards, always: node checks/installer.mjs tidy
# Then: powershell -ExecutionPolicy Bypass -File checks/installer-windows.ps1 -Pictures <folder>
param([string]$Pictures)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing
Add-Type @"
using System; using System.Runtime.InteropServices;
public class Win { [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint how); [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r); [DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, string l); [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, System.Text.StringBuilder l); [DllImport("user32.dll")] public static extern IntPtr SendMessage(IntPtr h, uint m, IntPtr w, IntPtr l); [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l); public struct R { public int L, T, Ri, B; } }
"@
[void][Win]::SetProcessDPIAware()
$out = (Resolve-Path "$PSScriptRoot\..\out").Path; $base = "$out\trial"; $app = "$base\app"; $data = "$base\data"
$auto = [System.Windows.Automation.AutomationElement]; $any = [System.Windows.Automation.Condition]::TrueCondition
function Get-Ours($ids) { @($auto::RootElement.FindAll('Children', $any) | Where-Object { $ids -contains $_.Current.ProcessId -and $_.Current.ClassName -eq '#32770' }) }
function Get-Family($id) { $all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId; $ids = @($id); do { $n = $ids.Count; $ids = @(@($ids) + @(($all | Where-Object { $ids -contains $_.ParentProcessId }).ProcessId) | Where-Object { $_ } | Select-Object -Unique) } while ($ids.Count -ne $n); $ids }
function Get-Words($w) { (@($w.FindAll('Descendants', $any)) | ForEach-Object { $_.Current.Name } | Where-Object { $_ }) -join ' | ' }
function Save-Picture($w, $name) { $h = [IntPtr]$w.Current.NativeWindowHandle; $r = New-Object Win+R; [void][Win]::GetWindowRect($h, [ref]$r); $b = New-Object Drawing.Bitmap ($r.Ri - $r.L), ($r.B - $r.T); $g = [Drawing.Graphics]::FromImage($b); $dc = $g.GetHdc(); [void][Win]::PrintWindow($h, $dc, 2); $g.ReleaseHdc($dc); $g.Dispose(); $b.Save("$Pictures\$name.png"); $b.Dispose() }
function Find-Button($w, $text) { @($w.FindAll('Descendants', $any)) | Where-Object { $_.Current.ClassName -eq 'Button' -and $_.Current.Name -match $text -and $_.Current.IsEnabled } | Select-Object -First 1 }
function Find-Box($w) { @($w.FindAll('Descendants', $any)) | Where-Object { $_.Current.ClassName -eq 'Edit' } | Select-Object -First 1 }
# waits for a window with this button, takes its picture, and says what is in it
function Wait-For($p, $button, $name, $seconds = 40) {
  $end = (Get-Date).AddSeconds($seconds)
  while ((Get-Date) -lt $end) { foreach ($w in (Get-Ours (Get-Family $p.Id))) { $b = Find-Button $w $button; if ($b) { Start-Sleep -Milliseconds 400; Save-Picture $w $name; Write-Host "[$name] $(Get-Words $w)"; $script:found = $w; return } }; Start-Sleep -Milliseconds 250 }
  throw "no window with the button $button for: $name"
}
# plain Windows messages, sent straight to our own window: the person's mouse and keyboard are not used
function Get-Handle($e) { [IntPtr]$e.Current.NativeWindowHandle }
function Push-Button($text) { [void][Win]::PostMessage((Get-Handle (Find-Button $script:found $text)), 0xF5, [IntPtr]::Zero, [IntPtr]::Zero) }
# the box "Run ..." on the last page is unticked: starting the trial is another check's work
function Clear-Run { $h = Get-Handle (Find-Button $script:found '^Run '); if ([Win]::SendMessage($h, 0xF0, [IntPtr]::Zero, [IntPtr]::Zero) -ne [IntPtr]::Zero) { [void][Win]::SendMessage($h, 0xF5, [IntPtr]::Zero, [IntPtr]::Zero) }; if ([Win]::SendMessage($h, 0xF0, [IntPtr]::Zero, [IntPtr]::Zero) -ne [IntPtr]::Zero) { throw 'the box Run is still ticked' } }
function Start-Installer($version, $name) { Start-Process "$out\trial-$version\$name $version installer.exe" -PassThru }
function Get-Folder { $t = New-Object Text.StringBuilder 600; [void][Win]::SendMessage((Get-Handle (Find-Box $script:found)), 0xD, [IntPtr]600, $t); $t.ToString() }
function Set-Folder($to) { [void][Win]::SendMessage((Get-Handle (Find-Box $script:found)), 0xC, [IntPtr]::Zero, [string]$to); if ((Get-Folder) -ne $to) { throw 'the folder was not taken' } }
function Wait-End($p) { [void]$p.WaitForExit(15000); if (-not $p.HasExited) { throw 'the installer is still open' } }

if (Test-Path $base) { throw "the trial folder is still there: $base" }
New-Item -ItemType Directory -Force $data | Out-Null; [IO.File]::WriteAllText("$data\planner.db", 'pretend data')
$p = $null; $desk = [Environment]::GetFolderPath('Desktop')
try {
  # the data folder is refused, in words. The installer adds the program's name to a folder without it, so such a folder is made here
  New-Item -ItemType Directory -Force "$data\Planner Trial" | Out-Null; [IO.File]::WriteAllText("$data\Planner Trial\planner.db", 'pretend data')
  $p = Start-Installer '0.1.0' 'Planner Trial'; Wait-For $p '^Install$' '1 folder'
  Write-Host ("suggested folder: " + (Get-Folder))
  Set-Folder "$data\Planner Trial"; Push-Button '^Install$'; Wait-For $p '^OK$' '2 refused'; Push-Button '^OK$'; Wait-End $p
  if (@(Get-ChildItem "$data\Planner Trial").Count -ne 1) { throw 'something was put into the data folder' }; Write-Host 'ok  a folder with planner data is refused, and nothing was put there'
  # the usual way
  $p = Start-Installer '0.1.0' 'Planner Trial'; Wait-For $p '^Install$' '3 folder'; Set-Folder $app; Push-Button '^Install$'; Wait-For $p '^Finish$' '4 finished' 60; Clear-Run; Push-Button '^Finish$'; Wait-End $p
  $real = @(Get-ChildItem $base -Recurse -Filter 'Planner Trial.exe'); if ($real.Count -ne 1) { throw 'the program is not there' }; Write-Host "ok  installed in $($real[0].DirectoryName)"
  # a newer version with another name, over it
  $p = Start-Installer '0.1.3' 'Trial Two'; Wait-For $p '^Install$' '5 folder of the new name'; Push-Button '^Install$'; Wait-For $p '^Finish$' '6 finished' 60; Clear-Run; Push-Button '^Finish$'; Wait-End $p
  $left = @(Get-ChildItem $base -Recurse -Filter 'Planner Trial.exe').Count; $new = @(Get-ChildItem $base -Recurse -Filter 'Trial Two.exe'); if ($left -or $new.Count -ne 1) { throw "old name left: $left, new name there: $($new.Count)" }; $where = $new[0].DirectoryName
  if ($where -ne "$app\Trial Two" -or (Test-Path "$app\Planner Trial")) { throw "wrong folder: $where" }
  if ((Test-Path "$desk\Planner Trial.lnk") -or -not (Test-Path "$desk\Trial Two.lnk")) { throw 'the shortcut has the wrong name' }; Write-Host "ok  a new name replaces the old one, with its shortcut, in $where"
  # uninstalling says where the data is. A copy of the uninstaller is started, as it does itself, so its windows can be followed
  $u = @(Get-ChildItem $where -Filter 'Uninstall*.exe')[0].FullName; Copy-Item $u "$base\uninstall-trial.exe"; $p = Start-Process "$base\uninstall-trial.exe" -ArgumentList "_?=$where" -PassThru
  Wait-For $p '^(Next|Uninstall)' '7 uninstall'; Push-Button '^(Next|Uninstall)'; Wait-For $p '^OK$' '8 where the data is'; Push-Button '^OK$'; Wait-For $p '^Finish$' '9 uninstalled'; Push-Button '^Finish$'; Wait-End $p
  if ((Test-Path "$where\Trial Two.exe") -or (Test-Path "$desk\Trial Two.lnk")) { throw 'the program is still there' }; if ([IO.File]::ReadAllText("$data\planner.db") -ne 'pretend data') { throw 'the data changed' }; Write-Host 'ok  uninstalled, and it said where the data is'
} catch { Write-Host "FAILED: $_"; if ($p -and -not $p.HasExited) { foreach ($w in (Get-Ours (Get-Family $p.Id))) { Write-Host ('window: ' + (Get-Words $w)) }; Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } }
