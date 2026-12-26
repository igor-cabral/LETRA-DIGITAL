/** Depois de alterar conteúdo, avisa os outros aparelhos (sobe a revisão) para que atualizem. */
export const touching = handler => async ctx => {
  const result = await handler(ctx);
  await ctx.store.touch();
  return result;
};
