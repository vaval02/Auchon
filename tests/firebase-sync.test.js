const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

for (const file of ['firebase-sync.js', 'www/firebase-sync.js']) {
    test(`${file}: les sauvegardes rapprochées conservent et synchronisent le dernier état`, async () => {
        const eventListeners = new Map();
        const authButtonListeners = new Map();
        const writes = [];
        const authButton = {
            style: {},
            addEventListener(type, handler) {
                authButtonListeners.set(type, handler);
            }
        };
        const user = { uid: 'user-1', email: 'user@example.com' };
        const auth = {
            currentUser: user,
            onAuthStateChanged(callback) {
                callback(user);
            },
            signOut() {
                return Promise.resolve();
            }
        };
        const firestore = function firestore() {
            return {
                collection() {
                    return {
                        doc() {
                            return {
                                set(data) {
                                    writes.push(data);
                                    return Promise.resolve();
                                },
                                onSnapshot() {
                                    return () => {};
                                }
                            };
                        }
                    };
                }
            };
        };
        firestore.FieldValue = { serverTimestamp: () => 'server-time' };
        const context = {
            console,
            setTimeout,
            clearTimeout,
            confirm() { return false; },
            localStorage: {
                getItem() { return null; },
                setItem() {}
            },
            document: {
                readyState: 'complete',
                body: { appendChild() {} },
                getElementById(id) {
                    return id === 'authBtn' ? authButton : null;
                }
            },
            window: {
                firebaseConfig: {
                    apiKey: 'test',
                    authDomain: 'test.example',
                    projectId: 'test-project',
                    appId: 'web:test'
                },
                addEventListener(type, handler) {
                    eventListeners.set(type, handler);
                }
            },
            firebase: {
                initializeApp() { return { name: 'test' }; },
                auth: Object.assign(() => auth, { GoogleAuthProvider: function GoogleAuthProvider() {} }),
                firestore
            }
        };
        vm.createContext(context);
        const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
        vm.runInContext(source, context);

        assert.deepEqual(Array.from(authButtonListeners.keys()), ['click']);
        const onSave = eventListeners.get('app:save');
        onSave({ detail: { payload: { shoppingList: { first: true } }, lastUpdated: 1 } });
        onSave({ detail: { payload: { shoppingList: { latest: true } }, lastUpdated: 2 } });

        await new Promise(resolve => setTimeout(resolve, 400));

        assert.equal(writes.length, 1);
        assert.deepEqual(JSON.parse(JSON.stringify(writes[0].shoppingList)), { latest: true });
        assert.equal(writes[0].lastUpdated, 2);
    });
}
