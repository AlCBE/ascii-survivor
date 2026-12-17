namespace AsciiSurvivor.Domain;

/// <summary>
/// Constantes base de las reglas de ASCII SURVIVOR.
/// </summary>
public static class GameRules
{
    public const int MaxActiveWeapons = 6;
    public const int MaxPassiveItems = 6;
    public const int MaxWeaponLevel = 8;
    public const int MaxPassiveLevel = 5;
    public const int StandardStageDurationSeconds = 30 * 60;
    public const int EvolutionMinElapsedSeconds = 10 * 60;
}
