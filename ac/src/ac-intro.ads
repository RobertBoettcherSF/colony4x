--  The intro splash (v0.19): a Lorenz attractor that draws itself while
--  the intro music plays, and the timing of everything on the splash.
--  Integers only (Q16 fixed point), so the picture at a given time is
--  the same in every browser and in the native check. The host draws:
--  it asks how many steps the attractor has taken by the music's clock
--  (Steps_Until), steps that many times, reads each point, and asks
--  Alpha how bright each cue is. No words cross; the host has the texts.

package AC.Intro with Pure is

   Frac_Bits : constant := 16;
   One       : constant := 2 ** Frac_Bits;

   --  The attractor stays inside about +-60 units; the limit is a
   --  guard so no product can overflow (the step saturates at it).
   Limit : constant := 100 * One;
   subtype Coord is Long_Long_Integer range -Limit .. Limit;

   type Lorenz is record
      X, Y, Z : Coord := 0;
   end record;

   --  Classic Lorenz: sigma 10, rho 28, beta 8/3, midpoint steps of
   --  1/128 time unit, started at (1, 1, 1).
   Start : constant Lorenz := (X => One, Y => One, Z => One);

   procedure Step (S : in out Lorenz);

   --  A coordinate in thousandths of a unit (rounded toward zero).
   function Milli (V : Coord) return Integer
   with Post => Milli'Result in -100_000 .. 100_000;

   ---------------------------------------------------------------
   --  The timeline, in milliseconds from the first note of the music.
   ---------------------------------------------------------------

   Total_Ms         : constant := 199_600;  --  the sound ends at 3:19.6
   Crossfade_Ms     : constant := 196_000;  --  the menu loop fades in here
   Presents_In_Ms   : constant := 5_000;    --  "Robert Boettcher presents"
   Presents_Full_Ms : constant := 7_500;
   Presents_Out_Ms  : constant := 15_000;
   Presents_Gone_Ms : constant := 18_000;
   Title_In_Ms      : constant := 25_000;   --  "Robert Boettcher's Colony4X", 7 s after presents is gone
   Title_Full_Ms    : constant := 27_500;   --  same 2.5 s fade-in as presents; then stays to the end
   Pulse_1_Ms       : constant := 134_000;  --  2:14
   Pulse_2_Ms       : constant := 176_000;  --  2:56
   Pulse_3_Ms       : constant := 196_000;  --  3:16, the close of the music
   Pulse_Len_Ms     : constant := 2_400;

   Cue_Draw     : constant := 0;   --  the attractor: fades in, fades out at the end
   Cue_Presents : constant := 1;
   Cue_Title    : constant := 2;
   Cue_Pulse    : constant := 3;   --  0 except just after each pulse time
   subtype Cue is Integer range Cue_Draw .. Cue_Pulse;

   subtype Permille is Integer range 0 .. 1000;

   --  How bright a cue is at time T_Ms (T_Ms past the end counts as the end).
   function Alpha (C : Cue; T_Ms : Natural) return Permille;

   --  How many steps the attractor has taken by T_Ms: 180 a second at
   --  the start, 600 a second at the end, so it speeds up as it draws.
   function Steps_Until (T_Ms : Natural) return Natural
   with Post => Steps_Until'Result <= 80_000;

   --  The picture turns once every 100 seconds: angle in 1/1000 turn.
   function Spin (T_Ms : Natural) return Natural
   with Post => Spin'Result < 1000;

end AC.Intro;
