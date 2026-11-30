--  Last-chance handler for the wasm build (D-003): reports the message
--  address and line to the host, which shows it and puts it in F9.
with System;

procedure AC.Last_Chance (Msg : System.Address; Line : Integer)
with Export, Convention => C, External_Name => "__gnat_last_chance_handler",
     No_Return;
