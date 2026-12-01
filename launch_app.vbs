Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

' Project Directory
projectDir = "C:\Users\tamil\.gemini\antigravity\scratch\handwriting_verification_system"

' Locate Python 3.12 executable
pyExe = "C:\Users\tamil\AppData\Local\Programs\Python\Python312\python.exe"
If Not fso.FileExists(pyExe) Then
    userProfile = WshShell.ExpandEnvironmentStrings("%USERPROFILE%")
    pyExeAlt = userProfile & "\AppData\Local\Programs\Python\Python312\python.exe"
    If fso.FileExists(pyExeAlt) Then
        pyExe = pyExeAlt
    Else
        pyExe = "py"
    End If
End If

' 1. Check if port 5001 is already listening
Set oExec = WshShell.Exec("cmd /c netstat -ano | findstr :5001 | findstr LISTENING")
sOutput = oExec.StdOut.ReadAll

If InStr(sOutput, "5001") = 0 Then
    ' 2. Start server completely silently in the background (0 = hidden, False = non-blocking)
    WshShell.Run "cmd /c cd /d """ & projectDir & """ && """ & pyExe & """ app.py", 0, False
    
    ' Wait until the server is listening and browser auto-opens from app.py
    isStarted = False
    For i = 1 To 20
        WScript.Sleep 500
        Set checkExec = WshShell.Exec("cmd /c netstat -ano | findstr :5001 | findstr LISTENING")
        If InStr(checkExec.StdOut.ReadAll, "5001") > 0 Then
            isStarted = True
            Exit For
        End If
    Next
    
    ' Fallback browser opener if not opened within 10 seconds
    If Not isStarted Then
        WshShell.Run "http://127.0.0.1:5001/"
    End If
Else
    ' Server already running, simply bring up the browser
    WshShell.Run "http://127.0.0.1:5001/"
End If
