# What Windows shows in the small preview of a window: the colour at one place of it, and which window has the keyboard. A small box shows for half a second, without taking the focus.
param([long]$src)
Add-Type -ReferencedAssemblies System.Windows.Forms,System.Drawing @'
using System; using System.Drawing; using System.Windows.Forms; using System.Runtime.InteropServices;
public class Quiet : Form { protected override bool ShowWithoutActivation { get { return true; } } protected override CreateParams CreateParams { get { var c = base.CreateParams; c.ExStyle |= 0x08000000 | 0x80 | 0x8; return c; } } }
public struct R { public int l, t, r, b; } public struct P { public uint f; public R d; public R s; public byte o; public bool v; public bool c; }
public static class D { [DllImport("dwmapi.dll")] public static extern int DwmRegisterThumbnail(IntPtr a, IntPtr b, out IntPtr t); [DllImport("dwmapi.dll")] public static extern int DwmUpdateThumbnailProperties(IntPtr t, ref P p); [DllImport("dwmapi.dll")] public static extern int DwmUnregisterThumbnail(IntPtr t);
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 public static string Look(long src) { if (src == 0) return "front " + GetForegroundWindow(); var f = new Quiet(); f.FormBorderStyle = FormBorderStyle.None; f.StartPosition = FormStartPosition.Manual; f.BackColor = Color.Blue; f.Bounds = new Rectangle(20, 20, 160, 110); f.Show(); IntPtr t; int r = DwmRegisterThumbnail(f.Handle, new IntPtr(src), out t); var p = new P(); p.f = 1 | 4 | 8; p.d = new R { l = 0, t = 0, r = 160, b = 110 }; p.o = 255; p.v = true; r |= DwmUpdateThumbnailProperties(t, ref p); for (int i = 0; i < 8; i++) { Application.DoEvents(); System.Threading.Thread.Sleep(50); }
  var b = new Bitmap(1, 1); using (var g = Graphics.FromImage(b)) g.CopyFromScreen(f.Left + 70, f.Top + 70, 0, 0, new Size(1, 1)); var c = b.GetPixel(0, 0); DwmUnregisterThumbnail(t); f.Close(); return "result " + r + " front " + GetForegroundWindow() + " colour " + c.R + "," + c.G + "," + c.B; } }
'@
[D]::Look($src)
