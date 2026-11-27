const DENOMINATIONS = [500, 200, 100];

export function calculateDispense(amount, inventory) {
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount % 100 !== 0) {
    return null;
  }

  function findCombination(index, remaining, notes) {
    if (remaining === 0) return notes;
    if (index === DENOMINATIONS.length) return null;

    const denomination = DENOMINATIONS[index];
    const available = Math.max(0, Math.floor(inventory[String(denomination)] ?? 0));
    const maxNotes = Math.min(available, Math.floor(remaining / denomination));

    for (let count = maxNotes; count >= 0; count -= 1) {
      const result = findCombination(index + 1, remaining - count * denomination, {
        ...notes,
        [denomination]: count
      });
      if (result) return result;
    }
    return null;
  }

  return findCombination(0, amount, {});
}

export function inventoryAfterDispense(notes) {
  return Object.fromEntries(
    DENOMINATIONS.map((denomination) => [
      String(denomination),
      notes[denomination] ?? 0
    ])
  );
}
