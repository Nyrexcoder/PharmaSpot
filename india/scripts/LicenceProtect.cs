using System;
using System.Security.Cryptography;
// Windows DPAPI bridge. No signing keys or entitlement decisions belong here.
class LicenceProtect {
    static int Main(string[] args) {
        try {
            if(args.Length != 1 || (args[0] != "protect" && args[0] != "unprotect")) return 2;
            byte[] input = Convert.FromBase64String(Console.In.ReadToEnd());
            byte[] result = args[0] == "protect"
                ? ProtectedData.Protect(input, null, DataProtectionScope.LocalMachine)
                : ProtectedData.Unprotect(input, null, DataProtectionScope.LocalMachine);
            Console.Out.Write(Convert.ToBase64String(result));
            return 0;
        } catch { Console.Error.Write("Windows could not protect or read licence state."); return 1; }
    }
}
