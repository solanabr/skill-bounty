/** FIXTURE (vuln R6) — Permit2 settlement with no facilitator/caller binding. */
export async function settleViaPermit2(signature, requirements) {
    // BUG: settlement does not restrict who may submit the transfer. Any observer
    // of the payment header can redeem the authorization first (Attack I-B).
    const tx = await proxy.settle(signature, requirements);
    await tx.wait();
    return { success: true, txHash: tx.hash, method: "transferWithAuthorization" };
}
