with System.Storage_Elements;

procedure AC.Last_Chance (Msg : System.Address; Line : Integer) is

   procedure Host_Crash (Msg_Addr : U32; Line_No : Integer)
   with Import, Convention => C, External_Name => "ac_host_crash", No_Return;

   use System.Storage_Elements;
begin
   Host_Crash (U32 (To_Integer (Msg)), Line);
end AC.Last_Chance;
