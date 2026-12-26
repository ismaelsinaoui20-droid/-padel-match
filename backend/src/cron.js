const cron = require('node-cron');
const prisma = require('./db');
const { archiveGroups } = require('./history');
const { getCycleStart, toISODate } = require('./cycle');

async function resetCycle() {
  // Tout ou rien : si l'historique ne peut pas être gardé, aucun groupe n'est effacé.
  await prisma.$transaction(
    async (tx) => {
      await archiveGroups(tx);
      await tx.message.deleteMany({});
      await tx.timeVote.deleteMany({});
      await tx.courtBookingVote.deleteMany({});
      await tx.matchGroupMember.deleteMany({});
      await tx.matchGroup.deleteMany({});
      await tx.duoInvite.deleteMany({});
      await tx.user.updateMany({ data: { availableDates: [], availableSlots: [] } });
    },
    { timeout: 60000 }
  );
  console.log('[cron] Cycle reset: availability and groups cleared, accounts kept.');
}

function scheduleCycleReset() {
  cron.schedule('0 0 * * 1', async () => {
    try {
      const today = toISODate(new Date());
      const cycleStart = getCycleStart();
      if (today !== cycleStart) {
        console.log(`[cron] Monday ${today} is mid-cycle (cycle started ${cycleStart}), skipping reset.`);
        return;
      }
      await resetCycle();
    } catch (err) {
      console.error('[cron] Cycle reset failed:', err);
    }
  });
}

module.exports = { resetCycle, scheduleCycleReset };
