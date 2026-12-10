import { DataGrid, type StorageAdapter } from '@normanaranez/react-gridwise';
import { personColumns } from './columns';
import { people } from './mockApi';

const data = people(300);

// A storage adapter can be async: save layouts to your backend per user.
// This one fakes a REST API with a 300 ms delay.
const fakeServer = new Map<string, string>();
const apiStorage: StorageAdapter = {
  async get(key) {
    await new Promise((r) => setTimeout(r, 300));
    return fakeServer.get(key) ?? null;
  },
  async set(key, value) {
    await new Promise((r) => setTimeout(r, 300));
    fakeServer.set(key, value);
  },
  async remove(key) {
    fakeServer.delete(key);
  },
};

export default function ApiStorage() {
  return <DataGrid columns={personColumns} data={data} getRowId={(r) => r.id} height={420} storage={apiStorage} storageKey="user-42:people" />;
}
