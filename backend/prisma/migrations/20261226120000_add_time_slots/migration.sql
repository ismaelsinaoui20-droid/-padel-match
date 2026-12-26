-- Les joueurs choisissent maintenant leurs horaires avec leurs jours, et chaque groupe a son horaire dès sa création.
-- Rien n'est effacé : les groupes déjà créés gardent "time" vide et continuent à voter l'heure dans le chat.
ALTER TABLE "User" ADD COLUMN "availableSlots" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "MatchGroup" ADD COLUMN "time" TEXT;
CREATE INDEX "MatchGroup_status_date_time_idx" ON "MatchGroup"("status", "date", "time");
