using System;
using System.IO;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Collections.Generic;
class BrandAssets {
 delegate bool Names(IntPtr module,IntPtr type,IntPtr name,IntPtr param);
 delegate bool Languages(IntPtr module,IntPtr type,IntPtr name,ushort language,IntPtr param);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern IntPtr LoadLibraryEx(string file,IntPtr reserved,uint flags);
 [DllImport("kernel32.dll")] static extern bool FreeLibrary(IntPtr module);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool EnumResourceNames(IntPtr module,IntPtr type,Names callback,IntPtr param);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool EnumResourceLanguages(IntPtr module,IntPtr type,IntPtr name,Languages callback,IntPtr param);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)] static extern IntPtr BeginUpdateResource(string file,bool deleteExisting);
 [DllImport("kernel32.dll",EntryPoint="UpdateResourceW",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool Update(IntPtr handle,IntPtr type,IntPtr name,ushort language,byte[] bytes,uint length);
 [DllImport("kernel32.dll",EntryPoint="UpdateResourceW",CharSet=CharSet.Unicode,SetLastError=true)] static extern bool UpdateNamed(IntPtr handle,IntPtr type,string name,ushort language,byte[] bytes,uint length);
 [DllImport("kernel32.dll",SetLastError=true)] static extern bool EndUpdateResource(IntPtr handle,bool discard);
 class Group {public int Id;public string Name;public ushort Language;}
 static void Check(bool okay){if(!okay)throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());}
 static void MakeIcon(string source,string destination){
  int[] sizes={16,24,32,48,64,128,256};var images=new List<byte[]>();
  using(var image=Image.FromFile(source))foreach(int size in sizes)using(var bitmap=new Bitmap(size,size,PixelFormat.Format32bppArgb)){
   using(var g=Graphics.FromImage(bitmap)){g.CompositingMode=CompositingMode.SourceCopy;g.InterpolationMode=InterpolationMode.HighQualityBicubic;g.PixelOffsetMode=PixelOffsetMode.HighQuality;g.DrawImage(image,new Rectangle(0,0,size,size));}
   using(var stream=new MemoryStream()){bitmap.Save(stream,ImageFormat.Png);images.Add(stream.ToArray());}
  }
  using(var writer=new BinaryWriter(File.Create(destination))){writer.Write((ushort)0);writer.Write((ushort)1);writer.Write((ushort)sizes.Length);int offset=6+16*sizes.Length;
   for(int i=0;i<sizes.Length;i++){writer.Write((byte)(sizes[i]==256?0:sizes[i]));writer.Write((byte)(sizes[i]==256?0:sizes[i]));writer.Write((byte)0);writer.Write((byte)0);writer.Write((ushort)1);writer.Write((ushort)32);writer.Write(images[i].Length);writer.Write(offset);offset+=images[i].Length;}
   foreach(var bytes in images)writer.Write(bytes);
  }
 }
 static void Stamp(string executable,string icon){
  byte[] ico=File.ReadAllBytes(icon);int count=BitConverter.ToUInt16(ico,4);if(count<1||count>32)throw new Exception("Invalid icon");var groups=new List<Group>();
  IntPtr module=LoadLibraryEx(executable,IntPtr.Zero,2);if(module==IntPtr.Zero)throw new Exception("Unable to read executable resources");
  try{EnumResourceNames(module,(IntPtr)14,delegate(IntPtr m,IntPtr type,IntPtr name,IntPtr p){long value=name.ToInt64();int id=value<=65535?(int)value:0;string text=id==0?Marshal.PtrToStringUni(name):null;EnumResourceLanguages(m,type,name,delegate(IntPtr lm,IntPtr lt,IntPtr ln,ushort language,IntPtr lp){groups.Add(new Group{Id=id,Name=text,Language=language});return true;},IntPtr.Zero);return true;},IntPtr.Zero);}finally{FreeLibrary(module);}
  if(groups.Count==0)groups.Add(new Group{Id=1,Language=1033});
  byte[] directory;using(var stream=new MemoryStream()){using(var writer=new BinaryWriter(stream)){writer.Write((ushort)0);writer.Write((ushort)1);writer.Write((ushort)count);for(int i=0;i<count;i++){writer.Write(ico,6+16*i,12);writer.Write((ushort)(256+i));}directory=stream.ToArray();}}
  IntPtr update=BeginUpdateResource(executable,false);if(update==IntPtr.Zero)throw new Exception("Unable to update executable icon");bool done=false;
  try{var languages=new HashSet<ushort>();foreach(var group in groups)languages.Add(group.Language);foreach(ushort language in languages)for(int i=0;i<count;i++){int size=BitConverter.ToInt32(ico,6+16*i+8),offset=BitConverter.ToInt32(ico,6+16*i+12);byte[] bytes=new byte[size];Buffer.BlockCopy(ico,offset,bytes,0,size);Check(Update(update,(IntPtr)3,(IntPtr)(256+i),language,bytes,(uint)bytes.Length));}
   foreach(var group in groups)Check(group.Name==null?Update(update,(IntPtr)14,(IntPtr)group.Id,group.Language,directory,(uint)directory.Length):UpdateNamed(update,(IntPtr)14,group.Name,group.Language,directory,(uint)directory.Length));
   Check(EndUpdateResource(update,false));done=true;
  }finally{if(!done)EndUpdateResource(update,true);}
 }
 static int Main(string[] args){try{if(args.Length!=3)throw new Exception("Use: ico PNG ICO, or stamp EXE ICO");if(args[0]=="ico")MakeIcon(args[1],args[2]);else if(args[0]=="stamp")Stamp(args[1],args[2]);else throw new Exception("Unknown operation");return 0;}catch(Exception e){Console.Error.WriteLine(e.Message);return 1;}}
}
