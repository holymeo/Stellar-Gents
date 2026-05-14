Option Explicit

Dim shell, fso, sourceDir, assetsDir, serverScript, nodeExe, appUrl
Dim command, ready

Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

sourceDir = fso.GetParentFolderName(WScript.ScriptFullName)
assetsDir = fso.BuildPath(sourceDir, "assets")
serverScript = fso.BuildPath(fso.BuildPath(assetsDir, "server"), "server.mjs")
appUrl = "http://127.0.0.1:4173/"
nodeExe = ResolveNodeExe(shell, fso)

If Not fso.FileExists(serverScript) Then
  MsgBox "Khong tim thay server: " & serverScript, vbCritical, "Stellar Gents"
  WScript.Quit 1
End If

If nodeExe = "" Then
  MsgBox "Khong tim thay Node.js. Hay cai Node.js hoac them node vao PATH.", vbCritical, "Stellar Gents"
  WScript.Quit 1
End If

command = "cmd.exe /d /c cd /d " & Quote(assetsDir) & " && " & Quote(nodeExe) & " " & Quote(serverScript)
shell.Run command, 0, False

ready = WaitForServer(appUrl, 12000)
shell.Run "cmd.exe /d /c start """" " & Quote(appUrl), 0, False

If Not ready Then
  MsgBox "Da goi server ngam nhung chua xac nhan duoc cong 4173. Neu trinh duyet chua mo app, hay chay lai file nay.", vbExclamation, "Stellar Gents"
End If

Function ResolveNodeExe(shellObj, fsoObj)
  Dim candidates, item, programFiles, programFilesX86
  programFiles = shellObj.ExpandEnvironmentStrings("%ProgramFiles%")
  programFilesX86 = shellObj.ExpandEnvironmentStrings("%ProgramFiles(x86)%")
  candidates = Array( _
    fsoObj.BuildPath(programFiles, "nodejs\node.exe"), _
    fsoObj.BuildPath(programFilesX86, "nodejs\node.exe") _
  )

  For Each item In candidates
    If fsoObj.FileExists(item) Then
      ResolveNodeExe = item
      Exit Function
    End If
  Next

  If CommandExists(shellObj, "node --version") Then
    ResolveNodeExe = "node"
  Else
    ResolveNodeExe = ""
  End If
End Function

Function CommandExists(shellObj, checkCommand)
  Dim exitCode
  exitCode = shellObj.Run("cmd.exe /d /c " & checkCommand & " >NUL 2>NUL", 0, True)
  CommandExists = (exitCode = 0)
End Function

Function WaitForServer(url, timeoutMs)
  Dim http, startedAt
  startedAt = Timer
  WaitForServer = False

  Do
    On Error Resume Next
    Set http = CreateObject("MSXML2.XMLHTTP")
    http.Open "GET", url & "api/health", False
    http.Send
    If Err.Number = 0 And http.Status = 200 Then
      WaitForServer = True
      Exit Function
    End If
    Err.Clear
    On Error GoTo 0

    WScript.Sleep 350
  Loop While ElapsedMs(startedAt) < timeoutMs
End Function

Function ElapsedMs(startedAt)
  Dim nowValue, elapsedSeconds
  nowValue = Timer
  If nowValue < startedAt Then
    elapsedSeconds = (86400 - startedAt) + nowValue
  Else
    elapsedSeconds = nowValue - startedAt
  End If
  ElapsedMs = elapsedSeconds * 1000
End Function

Function Quote(value)
  Quote = """" & value & """"
End Function
