-- Nettoyage demandé par le propriétaire du site : supprime tous les comptes sauf les admins,
-- avec leurs groupes, messages et historique. Ne s'exécute qu'une fois.
-- Sans compte admin, rien n'est supprimé (le site n'aurait plus aucun compte).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "User" WHERE "isAdmin") THEN
    DELETE FROM "Message";
    DELETE FROM "TimeVote";
    DELETE FROM "CourtBookingVote";
    DELETE FROM "MatchGroupMember";
    DELETE FROM "MatchGroup";
    DELETE FROM "MatchHistory";
    DELETE FROM "DuoInvite";
    DELETE FROM "DirectMessage";
    DELETE FROM "SavedPlayer";
    DELETE FROM "PlayerReport";
    DELETE FROM "PlayerBlock";
    DELETE FROM "User" WHERE NOT "isAdmin";
  END IF;
END $$;
