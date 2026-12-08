package com.sap.cap.cds.intellij.util;

import com.intellij.testFramework.LightPlatformTestCase;
import com.google.gson.JsonObject;
import com.google.gson.JsonArray;
import com.google.gson.JsonSyntaxException;
import org.json.JSONObject;
import org.junit.jupiter.api.Assertions;

import static com.sap.cap.cds.intellij.util.JsonUtil.isJsonEqual;
import static com.sap.cap.cds.intellij.util.JsonUtil.toSortedString;

public class JsonUtilTest extends LightPlatformTestCase {

    public void testFlattenRejectsExcessiveDepthWithoutStackOverflow() {
        JsonObject root = new JsonObject();
        JsonObject current = root;
        for (int i = 0; i < 1000; i++) {
            JsonObject nested = new JsonObject();
            current.add("nested", nested);
            current = nested;
        }
        current.addProperty("value", true);
        Assertions.assertThrows(JsonSyntaxException.class, () -> JsonUtil.flatten(root));
    }

    public void testFlattenPreservesOrdinarySettings() {
        JsonObject root = new JsonObject();
        JsonObject nested = new JsonObject();
        nested.addProperty("enabled", true);
        root.add("cds", nested);
        assertEquals(java.util.Map.of("cds.enabled", true), JsonUtil.flatten(root));
    }

    public void testFlattenRejectsDeepArraysBeforeSerialization() {
        JsonArray array = new JsonArray();
        for (int i = 0; i < 1000; i++) {
            JsonArray parent = new JsonArray();
            parent.add(array);
            array = parent;
        }
        JsonObject root = new JsonObject();
        root.add("array", array);
        Assertions.assertThrows(JsonSyntaxException.class, () -> JsonUtil.flatten(root));
    }

    public void testIsJsonEqual() {
        assertTrue(isJsonEqual("", ""));
        assertTrue(isJsonEqual("{}", "{}"));
        assertTrue(isJsonEqual("{ \"a\":  1}", "{\"a\": 1}"));
        assertTrue(isJsonEqual("{\"a\": 1, \"b\": 2}", "{\"b\": 2, \"a\": 1}"));

        assertFalse(isJsonEqual("{}", ""));
        assertFalse(isJsonEqual("", "{}"));
        assertFalse(isJsonEqual("{}", "{\"a\": 1}"));
        assertFalse(isJsonEqual("{\"a\": 1}", "{\"a\": 2}"));
        assertFalse(isJsonEqual("{\"a\": 1}", "{\"b\": 1}"));
        assertFalse(isJsonEqual("{\"a\": 1, \"b\": 2}", "{\"a\": 1}"));
    }

    public void testToSortedString() {
        assertEquals("{}", toSortedString(new JSONObject("{}")));
        assertEquals("{\"a\": 1}", toSortedString(new JSONObject("{\"a\": 1}")));
        assertEquals("{\n  \"a\": 1,\n  \"b\": 2\n}", toSortedString(new JSONObject("{\"b\": 2, \"a\": 1}")));
        assertEquals("{\n  \"a\": 1,\n  \"b\": 2\n}", toSortedString(new JSONObject("{\"a\": 1, \"b\": 2}")));
    }
}
