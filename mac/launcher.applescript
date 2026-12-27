set startScript to (POSIX path of (path to home folder)) & "Library/Application Support/BeamRemote/Start.command"
try
    do shell script "/bin/bash " & quoted form of startScript
on error errText
    display alert "Beam Remote" message errText as critical
end try
