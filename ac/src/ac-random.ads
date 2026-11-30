--  mulberry32, bit for bit the same stream as Colony4X game.js rand(S)
--  and ri(S,n). Integers only: ri's floor(rand*n) is (value*n)/2**32.

package AC.Random with Pure is

   use type Interfaces.Unsigned_32;

   type Generator is record
      State : U32 := 0;
   end record;

   --  game.js: S.rs = seed|0
   procedure Reset (G : out Generator; Seed : Integer)
   with Post => G.State = U32'Mod (Seed);

   --  game.js: (rand(S) * 2**32), the raw 32-bit draw.
   procedure Next (G : in out Generator; Value : out U32);

   --  game.js: ri(S, N). Exact for N up to 2**20.
   Max_Below : constant := 2 ** 20;
   procedure Below (G : in out Generator; N : Positive; Value : out Natural)
   with Pre => N <= Max_Below, Post => Value < N;

end AC.Random;
