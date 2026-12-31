; What this planner's installer does differently from the usual one.
; 1. It only installs for this Windows account, so it never needs an administrator password.
; 2. Before replacing or removing the program, it asks it to close by itself.
; 3. It never empties a folder. Only the program's own files go, one by one, so nothing of yours can be deleted with them.
; 4. It refuses a folder with planner data in it.
; 5. When you uninstall it, it says where your data is. It never deletes that.
!include "${PROJECT_DIR}\out\own-files.nsh"
!include "getProcessInfo.nsh"
Var pid

!macro customInstallMode
  StrCpy $isForceCurrentInstall 1
!macroend

!macro customCheckAppRunning
  ; this runs before anything is changed, with and without windows
  !ifndef BUILD_UNINSTALLER
    ; a version with a new name goes beside the old folder, not inside it
    ReadRegStr $R3 HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
    ${if} $R3 != ""
    ${andIf} "$INSTDIR" == "$R3\${APP_FILENAME}"
      ${GetParent} "$R3" $R3
      StrCpy $INSTDIR "$R3\${APP_FILENAME}"
      StrCpy $appExe "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
    ${endif}
    ${if} ${FileExists} "$INSTDIR\planner.db"
    ${orIf} "$INSTDIR" == "${PLANNER_DATA}"
    ${orIf} "$INSTDIR" == "${PLANNER_BACKUPS}"
      MessageBox MB_OK|MB_ICONSTOP "Your planner's data is kept in this folder:$\r$\n$INSTDIR$\r$\n$\r$\nStart the installer again and choose another folder for the program. Nothing was changed." /SD IDOK
      SetErrorLevel 3
      Quit
    ${endif}
  !endif
  ; which program is installed is written down, because an older version may have had another name
  ReadRegStr $R2 HKCU "${INSTALL_REGISTRY_KEY}" Program
  ${if} $R2 == ""
    StrCpy $R2 "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  ${endif}
  ${if} ${FileExists} "$R2"
    DetailPrint "Closing the planner"
    nsExec::Exec `"$R2" --close`
    Pop $0
  ${endif}
  !insertmacro IS_POWERSHELL_AVAILABLE
  ; it saves and closes by itself. Only a program that is still there after 15 tries is ended by the usual check below
  StrCpy $R4 0
  ${do}
    !insertmacro FIND_PROCESS "${APP_EXECUTABLE_FILENAME}" $R0
    ${if} $R0 != 0
    ${orIf} $R4 >= 15
      ${exitDo}
    ${endif}
    IntOp $R4 $R4 + 1
    Sleep 400
  ${loop}
  !insertmacro _CHECK_APP_RUNNING
!macroend

!macro customInstall
  WriteRegStr HKCU "${INSTALL_REGISTRY_KEY}" Program "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  ; the planner keeps the last three installers beside its backups, so an older version can be put back
  FileOpen $0 "$INSTDIR\resources\installed-from.txt" w
  FileWriteUTF16LE /BOM $0 "$EXEPATH"
  FileClose $0
!macroend

!macro customRemoveFiles
  SetOutPath $TEMP
  !insertmacro removeOwnFiles
!macroend

!macro customUnInstall
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/KEEP_APP_DATA" $R1
  ${if} ${Errors}
    ; removed for good, not replaced by a newer version
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "${APP_ID}"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "${APP_ID}"
    MessageBox MB_OK|MB_ICONINFORMATION "Your data stays on this PC:$\r$\n${PLANNER_DATA}$\r$\n$\r$\nYour backups are here:$\r$\n${PLANNER_BACKUPS}$\r$\n$\r$\nInstall the planner again to go on where you stopped." /SD IDOK
  ${endif}
!macroend
