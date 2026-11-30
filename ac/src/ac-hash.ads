--  32-bit FNV-1a, the same function as Colony4X game.js hash(S), which
--  folds the characters of a JSON text. Add_Int writes a number the way
--  JSON.stringify does for an integer.

package AC.Hash with Pure is

   Offset_Basis : constant U32 := 2_166_136_261;
   Prime        : constant U32 := 16_777_619;

   procedure Add_Byte (H : in out U32; B : U8);
   procedure Add_Char (H : in out U32; C : Character);
   procedure Add_Text (H : in out U32; S : String);
   procedure Add_Int (H : in out U32; V : Integer);
   procedure Add_U32 (H : in out U32; V : U32);

   --  game.js hash(S) for a state with no units, cities, factions or
   --  diplomacy: FNV-1a of JSON.stringify([rs,[],[],[],'']).
   function Colony_Empty_State (Rs : Integer) return U32;

end AC.Hash;
