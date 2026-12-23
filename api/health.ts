interface ApiResponse {
  status: (code: number) => ApiResponse;
  setHeader: (name: string, value: string) => void;
  json: (payload: unknown) => void;
}

export default function handler(_req: unknown, res: ApiResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.status(200).json({
    service: 'headspace-ai',
    status: 'healthy',
    version: '1.0.0',
    engines: [
      'ArrayForge',
      'LogSift',
      'SyntaxFold',
      'PatchTrim',
      'ChunkDedup',
      'ProseDistill',
      'MixedRouter',
    ],
    author: 'Gunjan Jain',
    timestamp: new Date().toISOString(),
  });
}
