import {
  Client,
  InvalidCredentialsError,
} from "ldapts";

import type { AuthUser } from "./auth.types";

export interface AdAuthenticator {
  authenticate(
    username: string,
    password: string
  ): Promise<AuthUser | null>;
}

function getAttribute(
  value: unknown
): string {
  if (Array.isArray(value)) {
    return String(value[0] ?? "");
  }

  return typeof value === "string" ? value : "";
}

function escapeLdapFilter(value: string): string {
  return value.replace(/[\\*()\x00]/g, (char) => {
    const codes: Record<string, string> = {
      "\\": "\\5c",
      "*": "\\2a",
      "(": "\\28",
      ")": "\\29",
      "\x00": "\\00",
    };

    return codes[char];
  });
}

export class LdapAuthService implements AdAuthenticator {
  async authenticate(
    username: string,
    password: string
  ): Promise<AuthUser | null> {
    const ldapUrl = process.env.LDAP_URL;
    const baseDn = process.env.LDAP_BASE_DN;
    const domain = process.env.LDAP_DOMAIN;

    if (!ldapUrl || !baseDn || !domain) {
      throw new Error(
        "Configurações LDAP não definidas."
      );
    }

    if (!ldapUrl.startsWith("ldaps://")) {
      throw new Error(
        "Autenticação LDAP exige conexão protegida."
      );
    }

    const login = username.trim();

    if (!login || !password) {
      return null;
    }

    const client = new Client({
      url: ldapUrl,
      timeout: 5000,
      connectTimeout: 5000,
    });

    try {
      await client.bind(
        `${login}${domain}`,
        password
      );

      const { searchEntries } = await client.search(
        baseDn,
        {
          scope: "sub",
          filter:
            `(&(objectClass=user)` +
            `(sAMAccountName=${escapeLdapFilter(login)}))`,
          attributes: [
            "displayName",
            "name",
            "memberOf",
            "sAMAccountName",
            "department",
            "physicalDeliveryOfficeName",
            "mail",
            "telephoneNumber",
          ],
        }
      );

      if (!searchEntries.length) {
        return null;
      }

      const user = searchEntries[0];

      const memberOf = user.memberOf
        ? Array.isArray(user.memberOf)
          ? user.memberOf
          : [user.memberOf]
        : [];

      const grupos = memberOf.map((dn) => {
        return String(dn)
          .split(",")[0]
          .replace(/^CN=/i, "");
      });

      return {
        username: login,
        nome_completo:
          getAttribute(user.displayName) ||
          getAttribute(user.name) ||
          login,
        department: getAttribute(user.department),
        physicalDeliveryOfficeName:
          getAttribute(
            user.physicalDeliveryOfficeName
          ),
        email: getAttribute(user.mail),
        ramal: getAttribute(user.telephoneNumber),
        grupos,
      };
    } catch (error: unknown) {
  if (error instanceof InvalidCredentialsError) {
    return null;
  }

  throw error;
} finally {
  await client.unbind().catch(() => undefined);
}
  }
}