package body AC.Intro is

   subtype Wide is Long_Long_Integer;

   function Clamp (V : Wide) return Coord is
     (if V > Limit then Limit elsif V < -Limit then -Limit else V);

   --  Q16 product.
   function Mul (A, B : Wide) return Wide is ((A * B) / One)
   with Pre => A in -2 * Limit .. 2 * Limit and then B in -2 * Limit .. 2 * Limit;

   type Delta_Vec is record
      DX, DY, DZ : Wide;
   end record;

   function Deriv (S : Lorenz) return Delta_Vec is
     (DX => 10 * (S.Y - S.X),
      DY => Mul (S.X, 28 * One - S.Z) - S.Y,
      DZ => Mul (S.X, S.Y) - (8 * S.Z) / 3);

   --  dt = 2 ** (-7); the midpoint is half a step along the slope.
   procedure Step (S : in out Lorenz) is
      D1 : constant Delta_Vec := Deriv (S);
      Mid : constant Lorenz :=
        (X => Clamp (S.X + D1.DX / 256),
         Y => Clamp (S.Y + D1.DY / 256),
         Z => Clamp (S.Z + D1.DZ / 256));
      D2 : constant Delta_Vec := Deriv (Mid);
   begin
      S := (X => Clamp (S.X + D2.DX / 128),
            Y => Clamp (S.Y + D2.DY / 128),
            Z => Clamp (S.Z + D2.DZ / 128));
   end Step;

   function Milli (V : Coord) return Integer is (Integer ((V * 1000) / One));

   --  0 before A, 1000 from B on, a straight line between (A < B).
   function Ramp (T, A, B : Natural) return Permille is
     (if T <= A then 0
      elsif T >= B then 1000
      else Permille ((Wide (T - A) * 1000) / Wide (B - A)))
   with Pre => A < B;

   function Pulse (T, At_Ms : Natural) return Permille is
     (if T < At_Ms or else T >= At_Ms + Pulse_Len_Ms then 0
      else 1000 - Ramp (T, At_Ms, At_Ms + Pulse_Len_Ms));

   function Alpha (C : Cue; T_Ms : Natural) return Permille is
      T : constant Natural := Natural'Min (T_Ms, Total_Ms);
   begin
      case C is
         when Cue_Draw =>
            return Natural'Min (Ramp (T, 0, 3_000), 1000 - Ramp (T, Crossfade_Ms, Total_Ms));
         when Cue_Presents =>
            return Natural'Min (Ramp (T, Presents_In_Ms, Presents_Full_Ms),
                                1000 - Ramp (T, Presents_Out_Ms, Presents_Gone_Ms));
         when Cue_Title =>
            return Natural'Min (Ramp (T, Title_In_Ms, Title_Full_Ms),
                                1000 - Ramp (T, Crossfade_Ms, Total_Ms));
         when Cue_Pulse =>
            return Natural'Max (Pulse (T, Pulse_1_Ms), Pulse (T, Pulse_2_Ms));
      end case;
   end Alpha;

   function Steps_Until (T_Ms : Natural) return Natural is
      T : constant Wide := Wide (Natural'Min (T_Ms, Total_Ms));
   begin
      --  180 t + 420 t**2 / (2 Total), t in seconds, T in milliseconds.
      return Natural ((180 * T) / 1000 + (420 * T * T) / (2 * Total_Ms * 1000));
   end Steps_Until;

   function Spin (T_Ms : Natural) return Natural is ((T_Ms / 100) mod 1000);

end AC.Intro;
