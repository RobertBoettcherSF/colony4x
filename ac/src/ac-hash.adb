package body AC.Hash is

   use Interfaces;

   procedure Add_Byte (H : in out U32; B : U8) is
   begin
      H := (H xor U32 (B)) * Prime;
   end Add_Byte;

   procedure Add_Char (H : in out U32; C : Character) is
   begin
      Add_Byte (H, U8 (Character'Pos (C)));
   end Add_Char;

   procedure Add_Text (H : in out U32; S : String) is
   begin
      for C of S loop
         Add_Char (H, C);
      end loop;
   end Add_Text;

   procedure Add_U32 (H : in out U32; V : U32) is
      Digits_Buf : array (1 .. 10) of U8 := [others => 0];
      Count : Natural := 0;
      Rest  : U32 := V;
   begin
      loop
         Count := Count + 1;
         Digits_Buf (Count) := U8 (Rest mod 10) + Character'Pos ('0');
         Rest := Rest / 10;
         exit when Rest = 0 or else Count = Digits_Buf'Last;
      end loop;
      for I in reverse 1 .. Count loop
         Add_Byte (H, Digits_Buf (I));
      end loop;
   end Add_U32;

   procedure Add_Int (H : in out U32; V : Integer) is
   begin
      if V < 0 then
         Add_Char (H, '-');
         --  Two's complement magnitude; also right for Integer'First.
         Add_U32 (H, (not U32'Mod (V)) + 1);
      else
         Add_U32 (H, U32 (V));
      end if;
   end Add_Int;

   function Colony_Empty_State (Rs : Integer) return U32 is
      H : U32 := Offset_Basis;
   begin
      Add_Char (H, '[');
      Add_Int (H, Rs);
      Add_Text (H, ",[],[],[],""""]");
      return H;
   end Colony_Empty_State;

end AC.Hash;
