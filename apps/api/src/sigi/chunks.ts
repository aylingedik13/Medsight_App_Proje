import { multilingualMatch, ragSearchAllowed, type RagChunk } from '@medsight/shared';

export function createChunkIndex(initial: RagChunk[] = []) {
  const chunks: RagChunk[] = [...initial];

  return {
    list() {
      return chunks;
    },
    replaceDocument(documentId: string, next: RagChunk[]) {
      for (let i = chunks.length - 1; i >= 0; i -= 1) {
        if (chunks[i]?.document_id === documentId) {
          chunks.splice(i, 1);
        }
      }
      chunks.push(...next);
    },
    deleteByOwner(userId: string) {
      for (let i = chunks.length - 1; i >= 0; i -= 1) {
        const chunk = chunks[i];
        if (chunk?.kapsam === 'kisisel' && chunk.kullanici_id === userId) {
          chunks.splice(i, 1);
        }
      }
    },
    search(query: string, userId: string, limit: number): RagChunk[] {
      const needle = query.toLocaleLowerCase('tr');
      return chunks
        .filter((chunk) => ragSearchAllowed(chunk, userId))
        .filter((chunk) => {
          const hay = chunk.icerik;
          return multilingualMatch(query, hay) || needle.split(' ').some((part) => part.length > 2 && hay.toLocaleLowerCase('tr').includes(part));
        })
        .slice(0, limit);
    },
  };
}

export type ChunkIndex = ReturnType<typeof createChunkIndex>;
