"""Small linear-elastic finite-element solver: gmsh meshes a watertight STL, scikit-fem assembles
ten-node tetrahedra, pyamg solves. Units are mm, N and MPa. Checked against beam theory in
tests/test_fea.py.
"""

from __future__ import annotations

import numpy as np

E_MPA, NU = 1500.0, 0.38  # printed PETG: modulus from Prusament's data sheet, Poisson ratio assumed


def mesh_stl(path: str, size: float, angle: float = 40.0) -> tuple[np.ndarray, np.ndarray]:
    """Tetrahedra filling a watertight STL: points (3, n) and connectivity (4, m)."""
    import gmsh

    gmsh.initialize(interruptible=False)
    try:
        gmsh.option.setNumber("General.Verbosity", 0)
        gmsh.merge(str(path))
        gmsh.model.mesh.removeDuplicateNodes()
        gmsh.model.mesh.classifySurfaces(np.radians(angle), True, True, np.pi)
        gmsh.model.mesh.createGeometry()
        loop = gmsh.model.geo.addSurfaceLoop([s for _, s in gmsh.model.getEntities(2)])
        gmsh.model.geo.addVolume([loop])
        gmsh.model.geo.synchronize()
        gmsh.option.setNumber("Mesh.MeshSizeMin", 0.4 * size)
        gmsh.option.setNumber("Mesh.MeshSizeMax", size)
        gmsh.option.setNumber("Mesh.Optimize", 1)
        gmsh.option.setNumber("Mesh.OptimizeNetgen", 1)
        gmsh.model.mesh.generate(3)
        tags, coords, _ = gmsh.model.mesh.getNodes()
        _, nodes = gmsh.model.mesh.getElementsByType(4)
    finally:
        gmsh.finalize()
    index = np.zeros(int(tags.max()) + 1, dtype=int)
    index[tags.astype(int)] = np.arange(len(tags))
    t = index[nodes.astype(int).reshape(-1, 4)]
    used, t = np.unique(t, return_inverse=True)
    return coords.reshape(-1, 3)[used].T.copy(), t.reshape(-1, 4).T.copy()


class Part:
    """An assembled part, ready to be loaded in several ways."""

    def __init__(self, points: np.ndarray, tets: np.ndarray):
        from skfem import Basis, ElementTetP2, ElementVector, MeshTet
        from skfem.models.elasticity import lame_parameters, linear_elasticity

        self.mesh = MeshTet(points, tets)
        self.basis = Basis(self.mesh, ElementVector(ElementTetP2()), intorder=2)
        self.lam, self.mu = lame_parameters(E_MPA, NU)
        self.k = linear_elasticity(self.lam, self.mu).assemble(self.basis)
        # every node (corners and edge midpoints): position, and its three unknowns
        nd, ed = self.basis.nodal_dofs, self.basis.edge_dofs
        mid = self.mesh.p[:, self.mesh.edges].mean(axis=1)
        self.x = np.hstack([self.mesh.p, mid])
        self.dofs = np.hstack([nd, ed])

    def solve(self, supports: np.ndarray, loads: list[tuple[np.ndarray, tuple[float, float, float]]]):
        """Hold the `supports` nodes; spread each total force (N) over its nodes. Returns displacements."""
        import pyamg

        if supports.sum() < 3:
            raise ValueError("support region selects too few nodes")
        f = np.zeros(self.basis.N)
        for nodes, force in loads:
            if not nodes.sum():
                raise ValueError("load region selects no nodes")
            for axis in range(3):
                f[self.dofs[axis, nodes]] += force[axis] / nodes.sum()
        fixed = self.dofs[:, supports].ravel()
        free = np.setdiff1d(np.arange(self.basis.N), fixed)
        k = self.k[free][:, free].tocsr()
        # rigid-body modes tell the multigrid what elasticity looks like
        xyz = np.zeros((self.basis.N, 6))
        for axis in range(3):
            xyz[self.dofs[axis], axis] = 1.0
        for r, (a, b) in enumerate(((1, 2), (2, 0), (0, 1))):
            xyz[self.dofs[a], 3 + r] = -self.x[b]
            xyz[self.dofs[b], 3 + r] = self.x[a]
        ml = pyamg.smoothed_aggregation_solver(k, B=xyz[free], smooth="energy")
        residuals: list[float] = []
        u = np.zeros(self.basis.N)
        u[free] = ml.solve(f[free], tol=1e-8, maxiter=600, accel="cg", residuals=residuals)
        if residuals[-1] > 1e-6 * residuals[0]:
            raise RuntimeError(f"solver did not converge: {residuals[-1] / residuals[0]:.1e}")
        return u

    def von_mises(self, u: np.ndarray) -> np.ndarray:
        """Von Mises stress at every quadrature point, shape (elements, points), MPa."""
        from skfem.helpers import sym_grad

        e = sym_grad(self.basis.interpolate(u))
        s = 2 * self.mu * e
        tr = e[0, 0] + e[1, 1] + e[2, 2]
        for i in range(3):
            s[i, i] += self.lam * tr
        dev = s.copy()
        p = (s[0, 0] + s[1, 1] + s[2, 2]) / 3
        for i in range(3):
            dev[i, i] -= p
        return np.sqrt(1.5 * np.einsum("ij...,ij...->...", dev, dev))
