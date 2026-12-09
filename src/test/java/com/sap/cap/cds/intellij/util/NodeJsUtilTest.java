package com.sap.cap.cds.intellij.util;

import com.intellij.testFramework.LightPlatformTestCase;

import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;

public class NodeJsUtilTest extends LightPlatformTestCase {

    public void testPathLookupSkipsRelativeDirectories() throws Exception {
        Path directory = Files.createTempDirectory("cds-node-path-");
        Path executable = directory.resolve("node.exe");
        try {
            Files.writeString(executable, "fixture");
            assertTrue(executable.toFile().setExecutable(true));
            String path = "." + File.pathSeparator + directory;
            assertEquals(executable.toString(), NodeJsUtil.findNodeInPath(path, true).orElseThrow());
            assertTrue(NodeJsUtil.findNodeInPath(".", true).isEmpty());
            assertTrue(NodeJsUtil.findNodeInPath(null, true).isEmpty());
        } finally {
            Files.deleteIfExists(executable);
            Files.deleteIfExists(directory);
        }
    }
}
