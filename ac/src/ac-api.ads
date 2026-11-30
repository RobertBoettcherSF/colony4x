--  Integer-only host interface (D-004). The only package with exports.
--  build.sh collects every External_Name below into the wasm-ld export
--  list. Strings never cross; the host maps codes to words.

with AC.Game;

package AC.API is

   The_Game : AC.Game.State;

   function Ready return Integer
   with Export, Convention => C, External_Name => "ac_ready";
   function ABI return Integer
   with Export, Convention => C, External_Name => "ac_abi_version";

   function New_Game (Seed : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_new";
   function Act (Code, A, B, C : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_act";

   function Turn return Integer
   with Export, Convention => C, External_Name => "ac_turn";
   function Seed return Integer
   with Export, Convention => C, External_Name => "ac_seed";
   function Rng_State return U32
   with Export, Convention => C, External_Name => "ac_rng_state";
   function Hash return U32
   with Export, Convention => C, External_Name => "ac_hash";

   function Log_Count return Integer
   with Export, Convention => C, External_Name => "ac_log_count";
   function Log (I, Field : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_log";

   function Event_Count return Integer
   with Export, Convention => C, External_Name => "ac_event_count";
   function Event (I, Field : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_event";
   function Events_Dropped return Integer
   with Export, Convention => C, External_Name => "ac_events_dropped";
   procedure Events_Clear
   with Export, Convention => C, External_Name => "ac_events_clear";

   --  Self-checks against the game.js oracle. They use their own local
   --  generator and never touch The_Game.
   Check_Capacity : constant := 10_000;
   function Check_Rng_Fill (Seed, Count, N : Integer) return Integer
   with Export, Convention => C, External_Name => "ac_check_rng_fill";
   function Check_Value (I : Integer) return U32
   with Export, Convention => C, External_Name => "ac_check_value";
   function Check_Colony_Hash (Rs : Integer) return U32
   with Export, Convention => C, External_Name => "ac_check_colony_hash";

end AC.API;
