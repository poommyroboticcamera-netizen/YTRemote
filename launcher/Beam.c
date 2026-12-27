// Universal GUI launcher. Resolve Resources relative to the executable, including on a translocated mount.
#include <mach-o/dyld.h>
#include <stdint.h>
#include <stdlib.h>
#include <libgen.h>
#include <unistd.h>
#include <stdio.h>
#include <limits.h>
int main(void) {
    char bin[PATH_MAX], actual[PATH_MAX], script[PATH_MAX];
    uint32_t size = sizeof(bin);
    if (_NSGetExecutablePath(bin, &size) == 0 && realpath(bin, actual)) {
        const char *parent = dirname(actual);
        int n = snprintf(script, sizeof(script), "%s/../Resources/Launch.sh", parent);
        if (n > 0 && n < (int)sizeof(script))
            execl("/bin/bash", "bash", script, (char *)NULL);
    }
    execl("/usr/bin/osascript","osascript","-e","display alert \"Beam Remote\" message \"Could not open Beam Remote. Please extract the entire application again.\" as critical",(char *)NULL);
    return 1;
}
