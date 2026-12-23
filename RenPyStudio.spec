# -*- mode: python ; coding: utf-8 -*-
from PyInstaller.utils.hooks import collect_all
from pathlib import Path
root = Path(SPECPATH)
datas = [(str(root/"frontend"),"frontend"),(str(root/"demo"),"demo"),(str(root/"RenPyStudio.ico"),".")]
binaries, hiddenimports = [], ["clr"]
for name in ("webview","pythonnet","clr_loader"):
    d,b,h=collect_all(name)
    datas+=d; binaries+=b; hiddenimports+=h
a=Analysis([str(root/"studio.py")],pathex=[str(root)],binaries=binaries,datas=datas,hiddenimports=hiddenimports)
pyz=PYZ(a.pure)
exe=EXE(pyz,a.scripts,a.binaries,a.datas,[],name="RenPyStudio",icon=str(root/"RenPyStudio.ico"),console=False,upx=False)
