// Diagnostic: the simplest possible function, in the classic Node style.
export default function handler(req, res) { res.status(200).json({ ok: true, node: process.version }); }
