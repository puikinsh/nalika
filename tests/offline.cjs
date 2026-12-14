// Release mode is restricted to the extracted server, including tabs opened later.
module.exports = async function blockExternal(context) {
  if (process.env.NALIKA_OFFLINE !== '1') return;
  const origin = new URL(process.env.BASE).origin;
  await context.route('**/*', (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort('blockedbyclient'),
  );
};
