# The Excel on this PC opens a file, without showing itself, and says what it reads. Nothing is changed or saved.
param([string]$File, [string]$Out)
$x = New-Object -ComObject Excel.Application; $x.Visible = $false; $x.DisplayAlerts = $false; $x.AutomationSecurity = 3; $x.EnableEvents = $false
try {
  $b = $x.Workbooks.Open($File, 0, $true); $all = @()
  foreach ($s in $b.Worksheets) {
    $r = $s.UsedRange; $rows = $r.Rows.Count; $cols = $r.Columns.Count; $v = $r.Value2; $values = @(); $n = [Math]::Min($rows, 400)
    for ($i = 1; $i -le $n; $i++) { $line = @(); for ($j = 1; $j -le $cols; $j++) { $line += , $v[$i, $j] }; $values += , $line }
    $shown = @(); for ($j = 1; $j -le [Math]::Min($cols, 9); $j++) { $shown += [string]$s.Cells.Item(2, $j).Text }
    $sum = $null; if ($s.Name -eq 'Water') { $sum = $x.WorksheetFunction.Sum($s.Range("B2:B$rows")) }
    $all += @{ name = $s.Name; rows = $rows; cols = $cols; formulas = [string]$r.HasFormula; values = $values; shown = $shown; sum = $sum; filter = [bool]$s.AutoFilterMode }
  }
  $b.Close($false); [IO.File]::WriteAllText($Out, (ConvertTo-Json @{ version = $x.Version; sheets = $all } -Depth 6 -Compress), (New-Object Text.UTF8Encoding $false))
} finally { $x.Quit(); [void][Runtime.InteropServices.Marshal]::ReleaseComObject($x); [GC]::Collect(); [GC]::WaitForPendingFinalizers() }
