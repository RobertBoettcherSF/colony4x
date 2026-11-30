package body AC.Random is

   use Interfaces;

   procedure Reset (G : out Generator; Seed : Integer) is
   begin
      G.State := U32'Mod (Seed);
   end Reset;

   procedure Next (G : in out Generator; Value : out U32) is
      T : U32;
   begin
      G.State := G.State + 16#6D2B_79F5#;
      T := G.State;
      T := (T xor Shift_Right (T, 15)) * (T or 1);
      T := (T + (T xor Shift_Right (T, 7)) * (T or 61)) xor T;
      Value := T xor Shift_Right (T, 14);
   end Next;

   procedure Below (G : in out Generator; N : Positive; Value : out Natural) is
      Raw : U32;
      Wide : U64;
   begin
      Next (G, Raw);
      Wide := Shift_Right (U64 (Raw) * U64 (N), 32);
      pragma Assert (Wide < U64 (N));
      Value := Natural (Wide);
   end Below;

end AC.Random;
