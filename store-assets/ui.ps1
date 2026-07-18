# OS-level UI automation helper for driving the Chrome Web Store dev console.
# Usage:
#   ui.ps1 -Action shot  -Out C:\path\shot.png      # screenshot of the Chrome devconsole window
#   ui.ps1 -Action click -X 100 -Y 200              # click at window-relative coords
#   ui.ps1 -Action doubleclick -X 100 -Y 200
#   ui.ps1 -Action paste -Text "hello"              # paste text via clipboard at current focus
#   ui.ps1 -Action key   -Keys "ctrl+a"             # press a key combo (ctrl+a, enter, tab, esc, ctrl+v)
#   ui.ps1 -Action scroll -X 600 -Y 400 -Delta -600 # scroll at window-relative coords (negative = down)
#   ui.ps1 -Action rect                             # print window rect
param(
  [Parameter(Mandatory=$true)][string]$Action,
  [int]$X, [int]$Y, [int]$Delta = -480,
  [string]$Out, [string]$Text, [string]$Keys,
  [string]$WindowTitle = ""
)

$ErrorActionPreference = "Stop"

Add-Type @"
using System;
using System.Runtime.InteropServices;
public class U {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, int dx, int dy, int dwData, IntPtr dwExtraInfo);
  [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, IntPtr dwExtraInfo);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
}
"@

[void][U]::SetProcessDPIAware()

function Get-ChromeWindow {
  $patterns = if ($WindowTitle) { @($WindowTitle) } else {
    @("*Store Listing*", "*Developer Dashboard*", "*Privacy practices*", "*Privacy*", "*Distribution*",
      "*Package*", "*Payments*", "*Test instructions*", "*Build*", "*Account*")
  }
  foreach ($p in $patterns) {
    $procs = Get-Process chrome -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -like $p }
    if ($procs) { return ($procs | Select-Object -First 1).MainWindowHandle }
  }
  throw "No Chrome devconsole window found"
}

function Focus-Window([IntPtr]$hwnd) {
  [void][U]::ShowWindow($hwnd, 3)   # SW_MAXIMIZE
  [void][U]::SetForegroundWindow($hwnd)
  Start-Sleep -Milliseconds 350
}

$hwnd = Get-ChromeWindow
$rect = New-Object U+RECT
[void][U]::GetWindowRect($hwnd, [ref]$rect)

switch ($Action) {
  "rect" {
    Write-Output "L=$($rect.Left) T=$($rect.Top) R=$($rect.Right) B=$($rect.Bottom) W=$($rect.Right-$rect.Left) H=$($rect.Bottom-$rect.Top)"
  }
  "shot" {
    Focus-Window $hwnd
    [void][U]::GetWindowRect($hwnd, [ref]$rect)
    Add-Type -AssemblyName System.Drawing
    $w = $rect.Right - $rect.Left; $h = $rect.Bottom - $rect.Top
    $bmp = New-Object System.Drawing.Bitmap($w, $h)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.CopyFromScreen($rect.Left, $rect.Top, 0, 0, (New-Object System.Drawing.Size($w, $h)))
    $g.Dispose()
    $bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
    $bmp.Dispose()
    Write-Output "SAVED $Out ${w}x${h}"
  }
  "click" {
    Focus-Window $hwnd
    [void][U]::GetWindowRect($hwnd, [ref]$rect)
    [void][U]::SetCursorPos($rect.Left + $X, $rect.Top + $Y)
    Start-Sleep -Milliseconds 120
    [U]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero)  # LEFTDOWN
    Start-Sleep -Milliseconds 60
    [U]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero)  # LEFTUP
    Start-Sleep -Milliseconds 250
    Write-Output "CLICKED $X,$Y (screen $($rect.Left+$X),$($rect.Top+$Y))"
  }
  "doubleclick" {
    Focus-Window $hwnd
    [void][U]::GetWindowRect($hwnd, [ref]$rect)
    [void][U]::SetCursorPos($rect.Left + $X, $rect.Top + $Y)
    Start-Sleep -Milliseconds 120
    for ($i = 0; $i -lt 2; $i++) {
      [U]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero)
      Start-Sleep -Milliseconds 40
      [U]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero)
      Start-Sleep -Milliseconds 60
    }
    Write-Output "DOUBLECLICKED $X,$Y"
  }
  "scroll" {
    Focus-Window $hwnd
    [void][U]::GetWindowRect($hwnd, [ref]$rect)
    [void][U]::SetCursorPos($rect.Left + $X, $rect.Top + $Y)
    Start-Sleep -Milliseconds 120
    [U]::mouse_event(0x0800, 0, 0, $Delta, [IntPtr]::Zero)  # WHEEL
    Start-Sleep -Milliseconds 250
    Write-Output "SCROLLED $Delta at $X,$Y"
  }
  "paste" {
    if ($Text.StartsWith("@")) { $Text = (Get-Content $Text.Substring(1) -Raw -Encoding UTF8).TrimEnd() }
    Set-Clipboard -Value $Text
    Start-Sleep -Milliseconds 150
    # Ctrl+V
    [U]::keybd_event(0x11, 0, 0, [IntPtr]::Zero)
    [U]::keybd_event(0x56, 0, 0, [IntPtr]::Zero)
    Start-Sleep -Milliseconds 60
    [U]::keybd_event(0x56, 0, 2, [IntPtr]::Zero)
    [U]::keybd_event(0x11, 0, 2, [IntPtr]::Zero)
    Start-Sleep -Milliseconds 250
    Write-Output "PASTED $($Text.Length) chars"
  }
  "key" {
    $map = @{
      "enter" = 0x0D; "tab" = 0x09; "esc" = 0x1B; "a" = 0x41; "v" = 0x56;
      "end" = 0x23; "home" = 0x24; "pagedown" = 0x22; "pageup" = 0x21;
      "down" = 0x28; "up" = 0x26; "backspace" = 0x08; "delete" = 0x2E; "f5" = 0x74
    }
    $parts = $Keys.ToLower().Split("+")
    $mods = @(); $main = $parts[-1]
    if ($parts.Count -gt 1) { $mods = $parts[0..($parts.Count - 2)] }
    foreach ($m in $mods) {
      $vk = switch ($m) { "ctrl" { 0x11 } "shift" { 0x10 } "alt" { 0x12 } }
      [U]::keybd_event($vk, 0, 0, [IntPtr]::Zero)
    }
    $mvk = $map[$main]
    if ($null -eq $mvk) { throw "Unknown key: $main" }
    [U]::keybd_event($mvk, 0, 0, [IntPtr]::Zero)
    Start-Sleep -Milliseconds 60
    [U]::keybd_event($mvk, 0, 2, [IntPtr]::Zero)
    foreach ($m in $mods) {
      $vk = switch ($m) { "ctrl" { 0x11 } "shift" { 0x10 } "alt" { 0x12 } }
      [U]::keybd_event($vk, 0, 2, [IntPtr]::Zero)
    }
    Start-Sleep -Milliseconds 250
    Write-Output "PRESSED $Keys"
  }
  "typetext" {
    Add-Type -AssemblyName System.Windows.Forms
    [System.Windows.Forms.SendKeys]::SendWait($Text)
    Start-Sleep -Milliseconds 300
    Write-Output "TYPED $Text"
  }
  default { throw "Unknown action: $Action" }
}
