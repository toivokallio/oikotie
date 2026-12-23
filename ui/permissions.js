// The browser can take away Oikotie's access to the login sites: the user can
// switch it off, and Firefox forgets it when a temporarily loaded copy is
// removed. Nothing runs on the pages then, so the extension's own pages have
// to notice and ask for it back.

const siteAccess = {
    // The login sites from the manifest, and the school's own login page when
    // one is given, that Oikotie may not run on right now.
    async missing(schoolDomain = '') {
        const origins = [...(extensionApi.runtime.getManifest()?.host_permissions || [])];
        if (schoolDomain) origins.push(`https://${schoolDomain}/adfs/ls/*`);
        if (!extensionApi.permissions?.contains) return [];
        try {
            const granted = await Promise.all(
                origins.map((origin) => extensionApi.permissions.contains({ origins: [origin] }))
            );
            return origins.filter((origin, i) => !granted[i]);
        } catch (error) {
            console.error('Oikotie: could not check site access', error);
            return [];
        }
    },

    // Call straight from a click, with nothing awaited before it: Firefox
    // only shows the question then.
    async request(origins) {
        if (!origins.length || !extensionApi.permissions?.request) return true;
        try {
            return await extensionApi.permissions.request({ origins });
        } catch (error) {
            console.error('Oikotie: could not ask for site access', error);
            return false;
        }
    },

    onChange(listener) {
        extensionApi.permissions?.onAdded?.addListener(listener);
        extensionApi.permissions?.onRemoved?.addListener(listener);
    }
};
