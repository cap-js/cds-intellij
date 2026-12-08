package com.sap.cap.cds.intellij.lsp4ij;

import com.intellij.execution.configurations.GeneralCommandLine;
import com.intellij.ide.impl.TrustedProjects;
import com.intellij.testFramework.LightPlatformTestCase;
import com.redhat.devtools.lsp4ij.server.CannotStartProcessException;
import org.junit.jupiter.api.Assertions;

import java.util.concurrent.atomic.AtomicInteger;


public class CdsLanguageServerStartTest extends LightPlatformTestCase {

    public void testUntrustedProjectDoesNotResolveOrStartCommand() {
        AtomicInteger calls = new AtomicInteger();
        boolean wasTrusted = TrustedProjects.isTrusted(getProject());
        TrustedProjects.setTrusted(getProject(), false);
        try {
            CdsLanguageServer server = new CdsLanguageServer(getProject(), () -> {
                calls.incrementAndGet();
                return new GeneralCommandLine("");
            });
            CannotStartProcessException error = Assertions.assertThrows(CannotStartProcessException.class, server::start);
            assertTrue(error.getMessage().contains("Trust this project"));
            assertEquals(0, calls.get());
        } finally {
            TrustedProjects.setTrusted(getProject(), wasTrusted);
        }
    }

    public void testStartRejectsBlankInterpreter() {
        CdsLanguageServer server = new CdsLanguageServer(getProject(), () -> new GeneralCommandLine(""));
        CannotStartProcessException thrown = null;
        try {
            server.start();
        } catch (CannotStartProcessException e) {
            thrown = e;
        }
        assertNotNull("start() must throw instead of launching a blank executable", thrown);
        String message = thrown.getMessage();
        assertNotNull("exception must carry a message", message);
        assertTrue(
                "guard must report the missing interpreter, got: " + message,
                message.contains("No suitable Node.js interpreter"));
    }
}
