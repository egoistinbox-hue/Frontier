import unittest

from blender_solidarc_recorder.step_export import StepExportError, mesh_to_step


class StepExportTests(unittest.TestCase):
    def setUp(self):
        self.vertices = [(0, 0, 0), (1, 0, 0), (0, 1, 0), (0, 0, 1)]
        # Outward orientation for a tetrahedron.
        self.triangles = [(0, 2, 1), (0, 1, 3), (0, 3, 2), (1, 2, 3)]

    def test_exports_valid_closed_step_brep(self):
        text = mesh_to_step("Tetra", self.vertices, self.triangles)
        self.assertIn("FILE_SCHEMA(('AUTOMOTIVE_DESIGN", text)
        self.assertIn("MANIFOLD_SOLID_BREP('Tetra'", text)
        self.assertIn("CLOSED_SHELL", text)
        self.assertIn("ADVANCED_FACE", text)
        self.assertTrue(text.endswith("END-ISO-10303-21;\n"))

    def test_refuses_open_mesh(self):
        with self.assertRaisesRegex(StepExportError, "open or non-manifold"):
            mesh_to_step("Open", self.vertices, self.triangles[:3])

    def test_refuses_inconsistent_winding(self):
        bad = list(self.triangles)
        bad[0] = (0, 1, 2)
        with self.assertRaisesRegex(StepExportError, "winding is inconsistent"):
            mesh_to_step("Bad", self.vertices, bad)

    def test_inverts_globally_inward_shell(self):
        inward = [(a, c, b) for a, b, c in self.triangles]
        text = mesh_to_step("InsideOut", self.vertices, inward)
        self.assertIn("MANIFOLD_SOLID_BREP('InsideOut'", text)


if __name__ == "__main__":
    unittest.main()
